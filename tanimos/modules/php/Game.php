<?php
/**
 *------
 * BGA framework: Gregory Isabelli & Emmanuel Colin & BoardGameArena
 * Tanimos implementation : © Jeff Mlakar
 *
 * This code has been produced on the BGA studio platform for use on http://boardgamearena.com.
 * See http://en.boardgamearena.com/#!doc/Studio for more information.
 * -----
 *
 * Game.php: setup, what each viewer sees, and the data helpers used by the state classes.
 *
 * Conventions
 * - Players are identified by their NUMBER (seat 1..N) everywhere in this game's own data.
 * - A "piece" is a tangram shape: S small triangle, M medium triangle, L large triangle,
 *   Q square, P parallelogram. Positions are exact (see Geo/Geo.php).
 * - Everything is public information except the order of the goal deck.
 */
declare(strict_types=1);

namespace Bga\Games\Tanimos;

use Bga\GameFramework\Actions\Debug;
use Bga\Games\Tanimos\Geo\Board;
use Bga\Games\Tanimos\Geo\Geo;
use Bga\Games\Tanimos\Material\Goals;
use Bga\Games\Tanimos\States\DraftPiece;

class Game extends \Bga\GameFramework\Table
{
    public const OPTION_TARGET = 100;
    public const OPTION_SUPPLY = 101;
    public const SUPPLY_CHOOSE = 1;
    public const SUPPLY_RANDOM = 2;
    /** Two random shapes are drawn and the player chooses which one goes on offer. */
    public const SUPPLY_PICK2 = 3;
    /** The offer is refilled from a bag of complete tangram sets. */
    public const SUPPLY_BAG = 4;
    /** One tangram set, and how many of them go into the bag each time it is empty. */
    public const TANGRAM_SET = ['S', 'S', 'M', 'L', 'L', 'Q', 'P'];
    public const BAG_SETS = 2;

    public const CACHE_SIZE = 3;
    public const OFFER_SIZE = 3;
    public const GOALS_PER_PLAYER = 3;
    /** The three shapes on offer at the start of the game. */
    public const INITIAL_OFFER = ['L', 'Q', 'P'];
    /** Random replacement: relative frequency of each shape (the proportions of one tangram set). */
    public const RANDOM_WEIGHTS = ['S' => 2, 'M' => 1, 'L' => 2, 'Q' => 1, 'P' => 1];
    /** Placements further than this from the first shape are refused (keeps numbers sane). */
    public const MAX_COORD = 400;

    public array $pieceNames;
    public array $kindNames;

    public function __construct()
    {
        parent::__construct();

        $this->bga->playerScore->setUseNo(true);
        $this->bga->playerScoreAux->setUseNo(true);
        $this->bga->playerStats->setUseNo(true);
        $this->bga->notify->setUseNo(true);

        $this->pieceNames = [
            'S' => clienttranslate('small triangle'),
            'M' => clienttranslate('medium triangle'),
            'L' => clienttranslate('large triangle'),
            'Q' => clienttranslate('square'),
            'P' => clienttranslate('parallelogram'),
        ];
        $this->kindNames = [
            'exact' => clienttranslate('exact'),
            'outline' => clienttranslate('outline'),
            'mirror' => clienttranslate('mirror'),
        ];

        // Fill in the usual placeholders of log messages.
        $this->bga->notify->addDecorator(function (string $message, array $args) {
            if (isset($args['playerNo']) && !isset($args['player_name']) && str_contains($message, '${player_name}')) {
                $args['player_name'] = $this->getPlayerNameByNo($args['playerNo']);
            }
            foreach (['piece_name' => 'pieceType', 'new_piece_name' => 'newPieceType'] as $placeholder => $key) {
                if (isset($args[$key]) && !isset($args[$placeholder]) && str_contains($message, '${' . $placeholder . '}')) {
                    $args[$placeholder] = $this->pieceNames[$args[$key]];
                    $args['i18n'][] = $placeholder;
                }
            }
            if (isset($args['kind']) && !isset($args['kind_name']) && str_contains($message, '${kind_name}')) {
                $args['kind_name'] = $this->kindNames[$args['kind']];
                $args['i18n'][] = 'kind_name';
            }
            return $args;
        });
    }

    // ---- options ---------------------------------------------------------------------------

    public function targetScore(): int
    {
        $v = (int) ($this->bga->tableOptions->get(self::OPTION_TARGET) ?? 15);
        return in_array($v, [10, 15, 20], true) ? $v : 15;
    }

    public function supplyMode(): int
    {
        $mode = (int) ($this->bga->tableOptions->get(self::OPTION_SUPPLY) ?? self::SUPPLY_CHOOSE);
        return in_array($mode, [self::SUPPLY_RANDOM, self::SUPPLY_PICK2, self::SUPPLY_BAG], true) ? $mode : self::SUPPLY_CHOOSE;
    }

    // ---- players ---------------------------------------------------------------------------

    /** @return int[] player numbers in seat order */
    public function playerNos(): array
    {
        $nos = array_map(fn ($p) => (int) $p['player_no'], $this->loadPlayersBasicInfos());
        sort($nos);
        return array_values($nos);
    }

    // ---- pieces ----------------------------------------------------------------------------

    private static function pieceRow(array $r): array
    {
        return [
            'id' => (int) $r['piece_id'],
            't' => $r['piece_type'],
            'loc' => $r['piece_location'],
            'arg' => (int) $r['piece_arg'],
            'ori' => (int) $r['piece_ori'],
            'pos' => [(int) $r['piece_p0'], (int) $r['piece_p1'], (int) $r['piece_p2'], (int) $r['piece_p3']],
            'player' => (int) $r['piece_player'],
        ];
    }

    /** Pieces in a location, in a stable order. $arg null = any. */
    public function getPieces(string $location, ?int $arg = null): array
    {
        $sql = 'SELECT * FROM `piece` WHERE `piece_location` = ?';
        $params = [$location];
        if ($arg !== null) {
            $sql .= ' AND `piece_arg` = ?';
            $params[] = $arg;
        }
        $rows = $this->bga->db->getObjectList($sql . ' ORDER BY `piece_arg`, `piece_id`', $params);
        return array_map(fn ($r) => self::pieceRow($r), $rows);
    }

    public function getPiece(int $id): ?array
    {
        $r = $this->bga->db->getObject('SELECT * FROM `piece` WHERE `piece_id` = ?', [$id]);
        return $r === null ? null : self::pieceRow($r);
    }

    public function createPiece(string $type, string $location, int $arg): array
    {
        $this->bga->db->execute('INSERT INTO `piece` (`piece_type`, `piece_location`, `piece_arg`) VALUES (?, ?, ?)', [$type, $location, $arg]);
        return $this->getPiece($this->bga->db->getLastInsertId());
    }

    /** The table as a rules object. Board pieces carry their database id. */
    public function loadBoard(): Board
    {
        $board = new Board();
        foreach ($this->getPieces('board') as $p) {
            $board->add(Geo::makePiece($p['t'], $p['ori'], $p['pos'], $p['id']));
        }
        return $board;
    }

    /** Shapes left in the bag (option "Bag"), as a list of types. Refilled when it is empty. */
    public function bag(): array
    {
        return $this->bga->globals->get('bag', []) ?? [];
    }

    /** Draw one shape from the bag at random; an empty bag is first refilled with new sets. */
    public function drawFromBag(): string
    {
        $bag = $this->bag();
        if (!$bag) {
            for ($i = 0; $i < self::BAG_SETS; $i++) {
                $bag = array_merge($bag, self::TANGRAM_SET);
            }
        }
        $i = bga_rand(0, count($bag) - 1);
        $type = $bag[$i];
        array_splice($bag, $i, 1);
        $this->bga->globals->set('bag', $bag);
        return $type;
    }

    /** Number of shapes of each type in the bag, or null when the table does not use a bag. */
    public function bagCounts(): ?array
    {
        if ($this->supplyMode() !== self::SUPPLY_BAG) {
            return null;
        }
        $counts = array_fill_keys(Geo::TYPES, 0);
        foreach ($this->bag() as $t) {
            $counts[$t]++;
        }
        return $counts;
    }

    /** The two shapes the active player is choosing between (option "Draw two, offer one"). */
    public function refillChoice(): ?array
    {
        return $this->bga->globals->get('refill', null);
    }

    public function randomPieceType(): string
    {
        $total = array_sum(self::RANDOM_WEIGHTS);
        $roll = bga_rand(1, $total);
        foreach (self::RANDOM_WEIGHTS as $t => $w) {
            $roll -= $w;
            if ($roll <= 0) {
                return $t;
            }
        }
        return 'S';
    }

    // ---- goals -----------------------------------------------------------------------------

    public static function goalDef(int $id): array
    {
        return Goals::CARDS[$id] + ['id' => $id];
    }

    /** @return int[] goal card numbers face up in front of a player, in a stable order */
    /** How each goal card is turned on the table (display only): [goalId => 0..7], steps of 45 degrees. */
    public function goalRotations(): array
    {
        return $this->bga->globals->get('goalRot', []) ?? [];
    }

    /**
     * A player turns one of their own goal cards (to compare it with the table). Allowed at any
     * time, also when it is not their turn; it changes nothing in the game. Everyone sees it.
     */
    public function rotateGoal(int $playerNo, int $goalId, int $rot): void
    {
        if (!in_array($goalId, $this->goalsInHand($playerNo), true)) {
            throw new \Bga\GameFramework\UserException(clienttranslate('You can only turn your own goal cards'));
        }
        $all = $this->goalRotations();
        $all[$goalId] = $rot;
        $this->bga->globals->set('goalRot', $all);
        $this->bga->notify->all('goalRotated', '', ['playerNo' => $playerNo, 'goalId' => $goalId, 'rot' => $rot]);
    }

    public function goalsInHand(int $playerNo): array
    {
        return array_map('intval', $this->bga->db->getSingleValueList(
            "SELECT `goal_id` FROM `goal` WHERE `goal_location` = 'hand' AND `goal_arg` = ? ORDER BY `goal_order`, `goal_id`",
            [$playerNo]
        ));
    }

    public function scoredGoals(?int $playerNo = null): array
    {
        $rows = $this->bga->db->getObjectList("SELECT * FROM `goal` WHERE `goal_location` = 'scored' ORDER BY `goal_order`");
        $out = [];
        foreach ($rows as $r) {
            if ($playerNo === null || (int) $r['goal_arg'] === $playerNo) {
                $out[] = ['id' => (int) $r['goal_id'], 'playerNo' => (int) $r['goal_arg'], 'kind' => $r['goal_kind'], 'points' => (int) $r['goal_points']];
            }
        }
        return $out;
    }

    public function deckCount(): int
    {
        return (int) $this->bga->db->getValue("SELECT COUNT(*) FROM `goal` WHERE `goal_location` = 'deck'");
    }

    /** Give the top card of the deck to a player. Returns its number, or null when the deck is empty. */
    public function drawGoal(int $playerNo): ?int
    {
        $id = $this->bga->db->getValue("SELECT `goal_id` FROM `goal` WHERE `goal_location` = 'deck' ORDER BY `goal_arg` LIMIT 1");
        if ($id === null) {
            return null;
        }
        // goal_order keeps the cards of a hand in the order they arrived
        $next = (int) $this->bga->db->getValue('SELECT COALESCE(MAX(`goal_order`), 0) + 1 FROM `goal`');
        $this->bga->db->execute("UPDATE `goal` SET `goal_location` = 'hand', `goal_arg` = ?, `goal_order` = ? WHERE `goal_id` = ?", [$playerNo, $next, (int) $id]);
        return (int) $id;
    }

    // ---- framework callbacks ---------------------------------------------------------------

    /** 0..100: the leader's share of the points needed to win. */
    public function getGameProgression()
    {
        return (int) min(100, round($this->bga->playerScore->getMax() * 100 / $this->targetScore()));
    }

    public function upgradeTableDb($from_version)
    {
    }

    /** Everything is public, so every viewer (players and spectators) gets the same data. */
    protected function getAllDatas(): array
    {
        $result = [];
        $scored = $this->scoredGoals();
        $result['players'] = [];
        foreach ($this->loadPlayersBasicInfos() as $player) {
            $no = (int) $player['player_no'];
            $result['players'][(int) $player['player_id']] = [
                'id' => (int) $player['player_id'],
                'no' => $no,
                'score' => $this->bga->playerScore->get($no),
                'goals' => $this->goalsInHand($no),
                'cache' => $this->getPieces('cache', $no),
                'scored' => array_values(array_filter($scored, fn ($g) => $g['playerNo'] === $no)),
            ];
        }
        $result['board'] = $this->getPieces('board');
        $result['offer'] = $this->getPieces('offer');
        $result['deckCount'] = $this->deckCount();
        $result['goalRot'] = (object) $this->goalRotations();
        $result['goalDefs'] = Goals::CARDS;
        $result['target'] = $this->targetScore();
        $result['supplyMode'] = $this->supplyMode();
        $result['bag'] = $this->bagCounts();
        return $result;
    }

    protected function setupNewGame($players, $options = [])
    {
        $gameinfos = $this->getGameinfos();
        $default_colors = $gameinfos['player_colors'];
        $query_values = [];
        foreach ($players as $player_id => $player) {
            $query_values[] = vsprintf("(%s, '%s', '%s')", [
                $player_id,
                array_shift($default_colors),
                addslashes($player['player_name']),
            ]);
        }
        static::DbQuery(
            sprintf(
                'INSERT INTO `player` (`player_id`, `player_color`, `player_name`) VALUES %s',
                implode(',', $query_values)
            )
        );
        $this->reattributeColorsBasedOnPreferences($players, $gameinfos['player_colors']);
        $this->reloadPlayersBasicInfos();

        $this->bga->tableStats->init(['piecesOnBoard'], 0);
        $this->bga->playerStats->init(['piecesPlaced', 'goalsExact', 'goalsOutline', 'goalsMirror', 'pointsPerShape', 'shapesDiscarded'], 0);

        // Goal deck: shuffle, then 3 cards face up for each player.
        $ids = array_keys(Goals::CARDS);
        shuffle($ids);
        foreach ($ids as $i => $id) {
            $this->bga->db->execute("INSERT INTO `goal` (`goal_id`, `goal_location`, `goal_arg`) VALUES (?, 'deck', ?)", [$id, $i + 1]);
        }
        foreach ($this->playerNos() as $no) {
            for ($i = 0; $i < self::GOALS_PER_PLAYER; $i++) {
                $this->drawGoal($no);
            }
        }

        // The three shapes to choose from.
        foreach (self::INITIAL_OFFER as $i => $t) {
            $this->createPiece($t, 'offer', $i + 1);
        }
        if ($this->supplyMode() === self::SUPPLY_BAG) {
            $bag = [];
            for ($i = 0; $i < self::BAG_SETS; $i++) {
                $bag = array_merge($bag, self::TANGRAM_SET);
            }
            $this->bga->globals->set('bag', $bag);
        }

        // Players take shapes in turn until everyone has 3; then the first player plays the first shape.
        $this->activeNextPlayer();
        return DraftPiece::class;
    }

    // ---- debug (Studio only) -----------------------------------------------------------------

    #[Debug(reload: true)]
    public function debug_setScore(int $playerNo, int $score)
    {
        $this->bga->playerScore->set($playerNo, $score);
    }

    /** Replace one of a player's goal cards by a given card (taken from wherever it is). */
    #[Debug(reload: true)]
    public function debug_giveGoal(int $playerNo, int $goalId)
    {
        $hand = $this->goalsInHand($playerNo);
        if ($hand) {
            $this->bga->db->execute("UPDATE `goal` SET `goal_location` = 'deck', `goal_arg` = 999 WHERE `goal_id` = ?", [$hand[0]]);
        }
        $this->bga->db->execute("UPDATE `goal` SET `goal_location` = 'hand', `goal_arg` = ?, `goal_kind` = NULL, `goal_points` = 0 WHERE `goal_id` = ?", [$playerNo, $goalId]);
    }

    /** Change the type of every shape in a player's cache. */
    #[Debug(reload: true)]
    public function debug_setCache(int $playerNo, string $types)
    {
        $pieces = $this->getPieces('cache', $playerNo);
        foreach (str_split(strtoupper($types)) as $i => $t) {
            if (isset($pieces[$i]) && isset(Geo::DEFS[$t])) {
                $this->bga->db->execute('UPDATE `piece` SET `piece_type` = ? WHERE `piece_id` = ?', [$t, $pieces[$i]['id']]);
            }
        }
    }

    /** Empty the goal deck, to test what happens when no replacement card is left. */
    #[Debug(reload: true)]
    public function debug_emptyDeck()
    {
        $this->bga->db->execute("UPDATE `goal` SET `goal_location` = 'removed' WHERE `goal_location` = 'deck'");
    }

    /**
     * Make a player stuck: the table becomes two medium triangles forming a square whose sides
     * are all sqrt(2) long with no dot in the middle, and the player's cache becomes 3 squares.
     * A square only has sides of 1, so none can be placed and the player must discard.
     */
    #[Debug(reload: true)]
    public function debug_stuck(int $playerNo)
    {
        $this->bga->db->execute("DELETE FROM `piece` WHERE `piece_location` = 'board'");
        foreach ([[0, [0, 0, 0, 0]], [4, [2, 0, 0, 0]]] as $i => [$ori, $pos]) {
            $this->bga->db->execute(
                "INSERT INTO `piece` (`piece_type`, `piece_location`, `piece_arg`, `piece_ori`, `piece_p0`, `piece_p1`, `piece_p2`, `piece_p3`, `piece_player`) VALUES ('M', 'board', ?, ?, ?, ?, ?, ?, ?)",
                [$i + 1, $ori, $pos[0], $pos[1], $pos[2], $pos[3], $playerNo]
            );
        }
        $this->debug_setCache($playerNo, str_repeat('Q', self::CACHE_SIZE));
    }
}
