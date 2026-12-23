<?php
// Plain PHP test runner (no Composer needed):  php tanimos/tests/geo_test.php
// Replays tests/vectors.json (produced by the JS engine) through the PHP engine.
declare(strict_types=1);

require __DIR__ . '/../modules/php/Geo/Geo.php';
require __DIR__ . '/../modules/php/Geo/Board.php';
require __DIR__ . '/../modules/php/Material/Goals.php';

use Bga\Games\Tanimos\Geo\Geo;
use Bga\Games\Tanimos\Geo\Board;
use Bga\Games\Tanimos\Material\Goals;

$fail = 0;
$checks = 0;
function check(bool $ok, string $msg): void
{
    global $fail, $checks;
    $checks++;
    if (!$ok) {
        $fail++;
        if ($fail <= 20) {
            echo "FAIL: $msg\n";
        }
    }
}

$v = json_decode(file_get_contents(__DIR__ . '/vectors.json'), true);
$t0 = microtime(true);
foreach ($v['games'] as $gi => $steps) {
    $b = new Board();
    foreach ($steps as $si => $s) {
        $p = Geo::makePiece($s['t'], $s['ori'], $s['pos']);
        check($b->isLegal($p), "game $gi step $si placement should be legal");
        $b->add($p);
        foreach ($s['probes'] as $pr) {
            $r = $b->illegalReason(Geo::makePiece($pr['t'], $pr['ori'], $pr['pos']));
            check($r === $pr['reason'], "game $gi step $si probe {$pr['t']}{$pr['ori']} expected '{$pr['reason']}' got '$r'");
        }
        if ($s['counts'] !== null) {
            $c = array_map(fn ($t) => count($b->allPlacements($t)), Geo::TYPES);
            check($c === $s['counts'], "game $gi step $si counts " . json_encode($c) . ' vs ' . json_encode($s['counts']));
        }
    }
}
$t1 = microtime(true);
foreach ($v['goals'] as $ci => $c) {
    $goal = Goals::CARDS[$c['goal']] + ['id' => $c['goal']];
    $b = new Board();
    foreach ($c['pieces'] as $i => [$t, $ori, $pos]) {
        $b->add(Geo::makePiece($t, $ori, $pos, $i));
    }
    foreach ([['placed', 'expect'], ['placed2', 'expect2']] as [$pk, $ek]) {
        $r = Geo::detectGoal($b, $b->pieces[$c[$pk]], $goal);
        $got = $r === null ? null : ['kind' => $r['kind'], 'points' => $r['points'], 'n' => count($r['pieces'])];
        check($got == $c[$ek], "goal case $ci (goal {$c['goal']}) $ek " . json_encode($got) . ' vs ' . json_encode($c[$ek]));
    }
}
$t2 = microtime(true);
check(Geo::psgn([7, -5]) === -1 && Geo::psgn([17, -12]) === 1 && Geo::psgn([0, 0]) === 0, 'psgn');
check(array_map(fn ($t) => count(Geo::distinctOrientations($t)), Geo::TYPES) === [8, 8, 8, 2, 8], 'orientation counts');
printf("%d checks, %d failed. placement part %.2fs, goal part %.2fs\n", $checks, $fail, $t1 - $t0, $t2 - $t1);
exit($fail ? 1 : 0);
