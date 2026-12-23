<?php
// Bots play whole games with the PHP rules engine (no BGA framework):  php tanimos/tests/selfplay.php [games] [players] [target]
// Checks that the engine and the zombie bot can carry a game to its end.
declare(strict_types=1);

require __DIR__ . '/../modules/php/Geo/Geo.php';
require __DIR__ . '/../modules/php/Geo/Board.php';
require __DIR__ . '/../modules/php/Geo/Bot.php';
require __DIR__ . '/../modules/php/Material/Goals.php';

use Bga\Games\Tanimos\Geo\Geo;
use Bga\Games\Tanimos\Geo\Board;
use Bga\Games\Tanimos\Geo\Bot;
use Bga\Games\Tanimos\Material\Goals;

$games = (int) ($argv[1] ?? 5);
$nPlayers = (int) ($argv[2] ?? 2);
$target = (int) ($argv[3] ?? 15);
mt_srand(42);
$rnd = fn (int $n) => mt_rand(0, $n - 1);
$t0 = microtime(true);
for ($g = 0; $g < $games; $g++) {
    $deck = array_keys(Goals::CARDS);
    shuffle($deck);
    $hands = $caches = $scores = [];
    for ($p = 0; $p < $nPlayers; $p++) {
        $hands[$p] = array_splice($deck, 0, 3);
        $caches[$p] = [];
        $scores[$p] = 0;
    }
    $offer = ['L', 'Q', 'P'];
    $draft = function (int $p) use (&$offer, &$caches, &$hands, $rnd) {
        $wanted = [];
        foreach ($hands[$p] as $id) {
            foreach (Goals::CARDS[$id]['pieces'] as $pc) {
                $wanted[$pc[0]] = true;
            }
        }
        $good = array_values(array_filter(array_keys($offer), fn ($i) => isset($wanted[$offer[$i]])));
        $slot = $good ? $good[$rnd(count($good))] : $rnd(3);
        $caches[$p][] = $offer[$slot];
        $types = array_keys($wanted) ?: Geo::TYPES;
        $offer[$slot] = $types[$rnd(count($types))];
    };
    for ($r = 0; $r < 3; $r++) {
        for ($p = 0; $p < $nPlayers; $p++) {
            $draft($p);
        }
    }
    $board = new Board();
    $turn = 0;
    $discards = 0;
    $kinds = ['exact' => 0, 'outline' => 0, 'mirror' => 0];
    $winner = null;
    while ($winner === null && $turn < 600) {
        $p = $turn % $nPlayers;
        $goals = array_map(fn ($id) => Goals::CARDS[$id] + ['id' => $id], $hands[$p]);
        $move = Bot::chooseMove($board, $caches[$p], $goals, $rnd);
        if ($move === null) {
            array_shift($caches[$p]);
            $discards++;
        } else {
            $shape = Geo::makePiece($move['t'], $move['ori'], $move['pos'], count($board->pieces));
            if (!$board->isLegal($shape)) {
                throw new RuntimeException('bot chose an illegal move');
            }
            array_splice($caches[$p], array_search($move['t'], $caches[$p], true), 1);
            $board->add($shape);
            foreach ($goals as $goal) {
                $res = Geo::detectGoal($board, $shape, $goal);
                if ($res) {
                    $scores[$p] += $res['points'];
                    $kinds[$res['kind']]++;
                    $hands[$p] = array_values(array_diff($hands[$p], [$goal['id']]));
                    if ($deck) {
                        $hands[$p][] = array_shift($deck);
                    }
                }
            }
            if ($scores[$p] >= $target) {
                $winner = $p;
                break;
            }
        }
        $draft($p);
        $turn++;
    }
    printf("game %d: %s after %d turns, %d shapes, scores %s, kinds %s, discards %d, deck left %d\n", $g + 1,
        $winner === null ? 'NO WINNER' : 'player ' . ($winner + 1) . ' wins', $turn + 1, count($board->pieces), implode('-', $scores), json_encode($kinds), $discards, count($deck));
}
printf("%.1fs\n", microtime(true) - $t0);
