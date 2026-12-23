<?php
/**
 * NextPlayer: pass the turn. A player whose cache is not full takes a shape (this is how the
 * setup rounds work: everyone takes in turn until all have 3); otherwise they play a shape.
 */
declare(strict_types=1);

namespace Bga\Games\Tanimos\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\Tanimos\Game;

class NextPlayer extends GameState
{
    function __construct(protected Game $game)
    {
        parent::__construct($game, id: 30, type: StateType::GAME, updateGameProgression: true);
    }

    function onEnteringState(int $activePlayerId)
    {
        $this->game->giveExtraTime($activePlayerId);
        $nextId = (int) $this->game->activeNextPlayer();
        $nextNo = (int) $this->game->getPlayerNoById($nextId);
        if (count($this->game->getPieces('cache', $nextNo)) < Game::CACHE_SIZE) {
            return DraftPiece::class;
        }
        return PlacePiece::class;
    }
}
