<?php
/**
 * EndScore: a player reached the points needed to win. The others are ranked by points;
 * ties are broken by the number of goal cards completed (playerScoreAux).
 */
declare(strict_types=1);

namespace Bga\Games\Tanimos\States;

use Bga\GameFramework\GameResult\GameResult;
use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\Tanimos\Game;

class EndScore extends GameState
{
    function __construct(protected Game $game)
    {
        parent::__construct($game, id: 98, type: StateType::GAME, updateGameProgression: true);
    }

    public function onEnteringState()
    {
        return GameResult::individualRanking();
    }
}
