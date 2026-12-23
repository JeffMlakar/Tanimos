<?php
/**
 * The pieces on the table, indexed for the placement rules. Pure PHP (see Geo.php).
 * JavaScript twin: class Board in modules/js/geo.js.
 */
declare(strict_types=1);

namespace Bga\Games\Tanimos\Geo;

final class Board
{
    /** @var array[] shapes as built by Geo::makePiece */
    public array $pieces = [];
    /** dot key => [[pieceIndex, edgeIndex], ...] */
    private array $dotMap = [];
    /** vector key => [start point, ...]: unit segments a new piece may lie on (already reversed) */
    private array $segMap = [];

    public function __construct(array $pieces = [])
    {
        foreach ($pieces as $p) {
            $this->add($p);
        }
    }

    public function add(array $piece): void
    {
        $idx = count($this->pieces);
        $this->pieces[] = $piece;
        foreach ($piece['edges'] as $ei => $e) {
            foreach ($piece['edgeKeys'][$ei] as $k) {
                $this->dotMap[$k][] = [$idx, $ei];
            }
            for ($j = 0; $j + 1 < count($e); $j++) {
                $this->segMap[Geo::key(Geo::sub($e[$j], $e[$j + 1]))][] = $e[$j + 1];
            }
        }
    }

    public function isEmpty(): bool
    {
        return count($this->pieces) === 0;
    }

    public function overlapsAny(array $piece): bool
    {
        foreach ($this->pieces as $q) {
            if (Geo::interiorsOverlap($piece, $q)) {
                return true;
            }
        }
        return false;
    }

    /** Rule 1 + rule 2: lies along an edge of a piece on the board with at least 2 dots lined up on it. */
    public function touchesWithTwoDots(array $piece): bool
    {
        foreach ($piece['edgeKeys'] as $ek) {
            $count = [];
            foreach ($ek as $k) {
                foreach ($this->dotMap[$k] ?? [] as [$pi, $fe]) {
                    $ck = $pi * 8 + $fe;
                    $count[$ck] = ($count[$ck] ?? 0) + 1;
                    if ($count[$ck] >= 2) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    /** Why a placement is illegal: '' (legal), 'overlap' or 'dots'. */
    public function illegalReason(array $piece): string
    {
        if ($this->isEmpty()) {
            return '';
        }
        if (!$this->touchesWithTwoDots($piece)) {
            return 'dots';
        }
        if ($this->overlapsAny($piece)) {
            return 'overlap';
        }
        return '';
    }

    public function isLegal(array $piece): bool
    {
        return $this->illegalReason($piece) === '';
    }

    /** Every legal placement of type $t in orientation $ori. On an empty board: the one at the origin. */
    public function placementsFor(string $t, int $ori): array
    {
        if ($this->isEmpty()) {
            return [Geo::makePiece($t, $ori, [0, 0, 0, 0])];
        }
        $base = Geo::makePiece($t, $ori, [0, 0, 0, 0]);
        $out = [];
        $seen = [];
        foreach ($base['edges'] as $e) {
            for ($j = 0; $j + 1 < count($e); $j++) {
                foreach ($this->segMap[Geo::key(Geo::sub($e[$j + 1], $e[$j]))] ?? [] as $s) {
                    $pos = Geo::sub($s, $e[$j]);
                    $pk = Geo::key($pos);
                    if (isset($seen[$pk])) {
                        continue;
                    }
                    $seen[$pk] = true;
                    $p = Geo::makePiece($t, $ori, $pos);
                    if (!$this->overlapsAny($p)) {
                        $out[] = $p;
                    }
                }
            }
        }
        return $out;
    }

    public function allPlacements(string $t): array
    {
        $out = [];
        foreach (Geo::distinctOrientations($t) as $ori) {
            foreach ($this->placementsFor($t, $ori) as $p) {
                $out[] = $p;
            }
        }
        return $out;
    }

    /** Is there any legal placement of type $t? (stops at the first one) */
    public function canPlace(string $t): bool
    {
        foreach (Geo::distinctOrientations($t) as $ori) {
            if ($this->placementsFor($t, $ori)) {
                return true;
            }
        }
        return false;
    }
}
