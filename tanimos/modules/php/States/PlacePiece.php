<?php
/**
 * PlacePiece: the active player plays one shape from their cache onto the table.
 * If that completes one or more of their goal cards, they score them and draw replacements.
 */
declare(strict_types=1);

namespace Bga\Games\Tanimos\States;

use Bga\GameFramework\Actions\CheckAction;
use Bga\GameFramework\Actions\Types\IntParam;
use Bga\GameFramework\NotificationMessage;
use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\GameFramework\States\PossibleAction;
use Bga\GameFramework\UserException;
use Bga\Games\Tanimos\Game;
use Bga\Games\Tanimos\Geo\Board;
use Bga\Games\Tanimos\Geo\Geo;

class PlacePiece extends GameState
{
    function __construct(protected Game $game)
    {
        parent::__construct($game, id: 10, type: StateType::ACTIVE_PLAYER);
    }

    /**
     * placeable: cache piece id => can it be placed somewhere?
     * stuck: none of the shapes can be placed (then one must be discarded instead).
     */
    public function getArgs(int $activePlayerNo): array
    {
        $board = $this->game->loadBoard();
        $placeable = [];
        $byType = [];
        foreach ($this->game->getPieces('cache', $activePlayerNo) as $p) {
            $byType[$p['t']] ??= $board->canPlace($p['t']);
            $placeable[$p['id']] = $byType[$p['t']];
        }
        return ['placeable' => $placeable, 'stuck' => !in_array(true, $placeable, true)];
    }

    /** Display only, allowed for every player at any time: see Game::rotateGoal. */
    #[PossibleAction]
    #[CheckAction(false)]
    public function actRotateGoal(#[IntParam(min: 1, max: 999)] int $goalId, #[IntParam(min: 0, max: 7)] int $rot, int $currentPlayerNo)
    {
        $this->game->gamestate->checkPossibleAction('actRotateGoal');
        $this->game->rotateGoal($currentPlayerNo, $goalId, $rot);
    }

    #[PossibleAction]
    public function actPlace(
        int $pieceId,
        #[IntParam(min: 0, max: 15)] int $ori,
        #[IntParam(min: -Game::MAX_COORD, max: Game::MAX_COORD)] int $p0,
        #[IntParam(min: -Game::MAX_COORD, max: Game::MAX_COORD)] int $p1,
        #[IntParam(min: -Game::MAX_COORD, max: Game::MAX_COORD)] int $p2,
        #[IntParam(min: -Game::MAX_COORD, max: Game::MAX_COORD)] int $p3,
        int $activePlayerNo,
    ) {
        $piece = $this->game->getPiece($pieceId);
        if ($piece === null || $piece['loc'] !== 'cache' || $piece['arg'] !== $activePlayerNo) {
            throw new UserException(clienttranslate('This shape is not in your cache'));
        }
        $board = $this->game->loadBoard();
        $shape = Geo::makePiece($piece['t'], $ori, [$p0, $p1, $p2, $p3], $pieceId);
        switch ($board->illegalReason($shape)) {
            case 'overlap':
                throw new UserException(clienttranslate('This shape would overlap another shape'));
            case 'dots':
                throw new UserException(clienttranslate('The shape must lie along an edge of a shape on the table, with at least 2 dots lined up'));
        }

        // Place it.
        $order = count($board->pieces) + 1;
        $this->bga->db->execute(
            "UPDATE `piece` SET `piece_location` = 'board', `piece_arg` = ?, `piece_ori` = ?, `piece_p0` = ?, `piece_p1` = ?, `piece_p2` = ?, `piece_p3` = ?, `piece_player` = ? WHERE `piece_id` = ?",
            [$order, $ori, $p0, $p1, $p2, $p3, $activePlayerNo, $pieceId]
        );
        $board->add($shape);
        $this->bga->tableStats->inc('piecesOnBoard', 1);
        $this->bga->playerStats->inc('piecesPlaced', 1, $activePlayerNo);
        $this->bga->notify->all('piecePlaced', clienttranslate('${player_name} places a ${piece_name}'), [
            'playerNo' => $activePlayerNo,
            'pieceType' => $piece['t'],
            'piece' => ['id' => $pieceId, 't' => $piece['t'], 'loc' => 'board', 'arg' => $order, 'ori' => $ori, 'pos' => [$p0, $p1, $p2, $p3], 'player' => $activePlayerNo],
        ]);

        // Goals: only the goals this player holds now, and only because of the shape just placed.
        $completed = [];
        foreach ($this->game->goalsInHand($activePlayerNo) as $goalId) {
            $res = Geo::detectGoal($board, $shape, Game::goalDef($goalId));
            if ($res !== null) {
                $completed[$goalId] = $res;
            }
        }
        foreach ($completed as $goalId => $res) {
            $this->scoreGoal($activePlayerNo, $goalId, $res);
        }
        $placed = $this->bga->playerStats->get('piecesPlaced', $activePlayerNo);
        $this->bga->playerStats->set('pointsPerShape', round($this->bga->playerScore->get($activePlayerNo) / max(1, $placed), 2), $activePlayerNo);

        if ($this->bga->playerScore->get($activePlayerNo) >= $this->game->targetScore()) {
            return EndScore::class;
        }
        return DraftPiece::class;
    }

    private function scoreGoal(int $playerNo, int $goalId, array $res): void
    {
        $order = (int) $this->bga->db->getValue('SELECT COALESCE(MAX(`goal_order`), 0) + 1 FROM `goal`');
        $this->bga->db->execute(
            "UPDATE `goal` SET `goal_location` = 'scored', `goal_kind` = ?, `goal_points` = ?, `goal_order` = ? WHERE `goal_id` = ?",
            [$res['kind'], $res['points'], $order, $goalId]
        );
        // The score counter update travels with its own notification; the log line is ours below.
        $score = $this->bga->playerScore->inc($playerNo, $res['points'], null);
        $this->bga->playerScoreAux->inc($playerNo, 1, null);
        $this->bga->playerStats->inc(['exact' => 'goalsExact', 'outline' => 'goalsOutline', 'mirror' => 'goalsMirror'][$res['kind']], 1, $playerNo);
        $newGoal = $this->game->drawGoal($playerNo);
        $this->bga->notify->all('goalCompleted', clienttranslate('${player_name} completes a goal card (${kind_name}) and scores ${points}'), [
            'playerNo' => $playerNo,
            'goalId' => $goalId,
            'kind' => $res['kind'],
            'points' => $res['points'],
            'pieceIds' => array_map(fn ($q) => $q['id'], $res['pieces']),
            'newGoal' => $newGoal,
            'deckCount' => $this->game->deckCount(),
            'score' => $score,
        ]);
    }

    /** Only when none of the 3 shapes can be placed: return one to the supply, then take a new one. */
    #[PossibleAction]
    public function actDiscard(int $pieceId, int $activePlayerNo)
    {
        $piece = $this->game->getPiece($pieceId);
        if ($piece === null || $piece['loc'] !== 'cache' || $piece['arg'] !== $activePlayerNo) {
            throw new UserException(clienttranslate('This shape is not in your cache'));
        }
        if (!$this->getArgs($activePlayerNo)['stuck']) {
            throw new UserException(clienttranslate('You must play a shape'));
        }
        $this->bga->db->execute('DELETE FROM `piece` WHERE `piece_id` = ?', [$pieceId]);
        $this->bga->playerStats->inc('shapesDiscarded', 1, $activePlayerNo);
        $this->bga->notify->all('pieceDiscarded', clienttranslate('${player_name} cannot place any shape and discards a ${piece_name}'), [
            'playerNo' => $activePlayerNo,
            'pieceType' => $piece['t'],
            'pieceId' => $pieceId,
        ]);
        return DraftPiece::class;
    }

    /**
     * A player who left: complete a goal if one move does it, otherwise build towards one,
     * otherwise play anywhere. This also makes the Studio auto-play buttons finish a game.
     */
    function zombie(int $playerNo)
    {
        $board = $this->game->loadBoard();
        $cache = $this->game->getPieces('cache', $playerNo);
        $goals = array_map(fn ($id) => Game::goalDef($id), $this->game->goalsInHand($playerNo));
        $move = \Bga\Games\Tanimos\Geo\Bot::chooseMove($board, array_map(fn ($p) => $p['t'], $cache), $goals, fn (int $n) => bga_rand(0, $n - 1));
        if ($move === null) {
            return $this->actDiscard($cache[0]['id'], $playerNo);
        }
        foreach ($cache as $p) {
            if ($p['t'] === $move['t']) {
                return $this->actPlace($p['id'], $move['ori'], $move['pos'][0], $move['pos'][1], $move['pos'][2], $move['pos'][3], $playerNo);
            }
        }
        return $this->actDiscard($cache[0]['id'], $playerNo);
    }
}
