<?php
/**
 * ChooseRefill: only with the table option "Draw two, offer one". The active player has just
 * taken a shape from the offer; two random shapes were drawn (Game::refillChoice) and the player
 * chooses which of the two fills the empty place. The other one is returned to the supply.
 */
declare(strict_types=1);

namespace Bga\Games\Tanimos\States;

use Bga\GameFramework\Actions\CheckAction;
use Bga\GameFramework\Actions\Types\IntParam;
use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\GameFramework\States\PossibleAction;
use Bga\GameFramework\UserException;
use Bga\Games\Tanimos\Game;

class ChooseRefill extends GameState
{
    function __construct(protected Game $game)
    {
        parent::__construct($game, id: 21, type: StateType::ACTIVE_PLAYER);
    }

    public function getArgs(): array
    {
        $refill = $this->game->refillChoice();
        return ['slot' => $refill['slot'] ?? 0, 'types' => $refill['types'] ?? []];
    }

    /** Display only, allowed for every player at any time: see Game::rotateGoal. */
    #[PossibleAction]
    #[CheckAction(false)]
    public function actRotateGoal(#[IntParam(min: 1, max: 999)] int $goalId, #[IntParam(min: 0, max: 7)] int $rot, int $currentPlayerNo)
    {
        $this->game->gamestate->checkPossibleAction('actRotateGoal');
        $this->game->rotateGoal($currentPlayerNo, $goalId, $rot);
    }

    /** @param int $choice 0 or 1: which of the two drawn shapes goes on offer */
    #[PossibleAction]
    public function actRefill(#[IntParam(min: 0, max: 1)] int $choice, int $activePlayerNo)
    {
        $refill = $this->game->refillChoice();
        if ($refill === null || !isset($refill['types'][$choice])) {
            throw new UserException(clienttranslate('There is nothing to choose'));
        }
        $type = $refill['types'][$choice];
        $new = $this->game->createPiece($type, 'offer', (int) $refill['slot']);
        $this->bga->globals->delete('refill');
        $this->bga->notify->all('offerRefilled', clienttranslate('${player_name} puts a ${new_piece_name} on offer'), [
            'playerNo' => $activePlayerNo,
            'newPieceType' => $type,
            'slot' => (int) $refill['slot'],
            'newPiece' => $new,
        ]);
        return NextPlayer::class;
    }

    function zombie(int $playerNo)
    {
        return $this->actRefill((int) $this->getRandomZombieChoice([0, 1]), $playerNo);
    }
}
