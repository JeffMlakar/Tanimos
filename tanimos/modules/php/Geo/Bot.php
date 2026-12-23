<?php
/**
 * A simple goal-seeking player, used for zombie turns (a player who left) and by the Studio
 * auto-play buttons. Pure PHP. JavaScript twin: modules/js/bot.js (which also drafts shapes).
 *
 * Idea: a "plan" is one goal card laid on the table in a definite position (goal, orientation,
 * translation), anchored on a shape that is already there. A plan is alive while the places of
 * its missing shapes are free. The bot plays the missing shape of the best plan it can serve:
 * one that completes a card first, then the plan that is most advanced.
 */
declare(strict_types=1);

namespace Bga\Games\Tanimos\Geo;

final class Bot
{
    /** [normKey, minVertex]: the shape up to translation, and the vertex used to align it. */
    private static function norm(array $shape): array
    {
        $m = $shape['verts'][0];
        foreach ($shape['verts'] as $v) {
            if ($v < $m) {
                $m = $v;
            }
        }
        $ks = [];
        foreach ($shape['verts'] as $v) {
            $ks[] = Geo::key(Geo::sub($v, $m));
        }
        sort($ks, SORT_STRING);
        return [$shape['t'] . ':' . implode(';', $ks), $m];
    }

    /**
     * Every live plan: ['goal', 'points', 'present' => n, 'total' => n, 'missing' => [shape, ...]].
     */
    public static function plans(Board $board, array $goals): array
    {
        $onBoard = [];
        $byNorm = [];
        foreach ($board->pieces as $q) {
            $onBoard[$q['shapeKey']] = true;
            [$nk, $m] = self::norm($q);
            $byNorm[$nk][] = $m;
        }
        $plans = [];
        $seen = [];
        foreach ($goals as $goal) {
            foreach (Geo::prepareGoal($goal) as $e) {
                $points = $e['mirror'] ? $goal['mirror'] : $goal['exact'];
                foreach ($e['shapes'] as $s) {
                    [$nk, $sm] = self::norm($s);
                    foreach ($byNorm[$nk] ?? [] as $qm) {
                        $t = Geo::sub($qm, $sm);
                        $ck = $goal['id'] . '|' . $e['T'] . '|' . Geo::key($t);
                        if (isset($seen[$ck])) {
                            continue;
                        }
                        $seen[$ck] = true;
                        $present = 0;
                        $missing = [];
                        $alive = true;
                        foreach ($e['shapes'] as $s2) {
                            $p = Geo::translateShape($s2, $t);
                            if (isset($onBoard[$p['shapeKey']])) {
                                $present++;
                            } elseif ($board->overlapsAny($p)) {
                                $alive = false;
                                break;
                            } else {
                                $missing[] = $p;
                            }
                        }
                        if ($alive && $missing) {
                            $plans[] = ['goal' => $goal['id'], 'points' => $points, 'present' => $present, 'total' => count($e['shapes']), 'missing' => $missing];
                        }
                    }
                }
            }
        }
        return $plans;
    }

    /** A placement (t, ori, pos) that produces exactly this shape. */
    private static function placementOf(array $shape): ?array
    {
        foreach (Geo::distinctOrientations($shape['t']) as $ori) {
            $base = Geo::makePiece($shape['t'], $ori, [0, 0, 0, 0]);
            if (count($base['verts']) !== count($shape['verts'])) {
                continue;
            }
            foreach ($shape['verts'] as $v) {
                $pos = Geo::sub($v, $base['verts'][0]);
                if (Geo::makePiece($shape['t'], $ori, $pos)['shapeKey'] === $shape['shapeKey']) {
                    return ['t' => $shape['t'], 'ori' => $ori, 'pos' => $pos];
                }
            }
        }
        return null;
    }

    /**
     * @param string[] $cacheTypes shapes the player may play
     * @param array[] $goals the player's goal cards (Game::goalDef)
     * @param callable $rnd fn(int $n): int in 0..$n-1
     * @return ?array ['t', 'ori', 'pos'] or null when nothing can be placed
     */
    public static function chooseMove(Board $board, array $cacheTypes, array $goals, callable $rnd): ?array
    {
        $cacheTypes = array_values(array_unique($cacheTypes));
        if (!$cacheTypes) {
            return null;
        }
        $wanted = [];
        foreach ($goals as $g) {
            foreach ($g['pieces'] as $p) {
                $wanted[$p[0]] = ($wanted[$p[0]] ?? 0) + 1;
            }
        }
        $useful = array_values(array_filter($cacheTypes, fn ($t) => isset($wanted[$t])));

        if ($board->isEmpty()) {
            $pool = $useful ?: $cacheTypes;
            return ['t' => $pool[$rnd(count($pool))], 'ori' => 0, 'pos' => [0, 0, 0, 0]];
        }

        // 1. serve the best plan
        $best = null;
        $bestValue = -1.0;
        foreach (self::plans($board, $goals) as $plan) {
            $left = count($plan['missing']);
            $value = $left === 1
                ? 1000 + 10 * $plan['points']
                : 100 * ($plan['present'] + 1) / $plan['total'] + $plan['points'];
            if ($value < $bestValue) {
                continue;
            }
            foreach ($plan['missing'] as $m) {
                if (!in_array($m['t'], $cacheTypes, true) || !$board->touchesWithTwoDots($m)) {
                    continue;
                }
                // equal values: keep one at random
                if ($value > $bestValue || $rnd(2) === 0) {
                    $pl = self::placementOf($m);
                    if ($pl !== null) {
                        $best = $pl;
                        $bestValue = $value;
                    }
                }
            }
        }
        if ($best !== null) {
            return $best;
        }

        // 2. otherwise put a shape that a goal uses somewhere (it becomes the anchor of new plans),
        // 3. otherwise anything that fits
        foreach ([$useful, $cacheTypes] as $pool) {
            $pool = array_values($pool);
            // random order
            for ($i = count($pool) - 1; $i > 0; $i--) {
                $j = $rnd($i + 1);
                [$pool[$i], $pool[$j]] = [$pool[$j], $pool[$i]];
            }
            foreach ($pool as $t) {
                $options = $board->allPlacements($t);
                if ($options) {
                    $p = $options[$rnd(count($options))];
                    return ['t' => $t, 'ori' => $p['ori'], 'pos' => $p['pos']];
                }
            }
        }
        return null;
    }
}
