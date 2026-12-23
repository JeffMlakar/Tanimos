<?php
/**
 * DraftPiece: the active player takes one of the 3 shapes on offer into their cache, and the
 * gap is filled: by a shape of their choice, or by a random one (table option "New shapes").
 * Used both during setup (everyone fills their cache) and at the end of every turn.
 */
declare(strict_types=1);

namespace Bga\Games\Tanimos\States;

use Bga\GameFramework\Actions\CheckAction;
use Bga\GameFramework\Actions\Types\IntParam;
use Bga\GameFramework\Actions\Types\StringParam;
use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\GameFramework\States\PossibleAction;
use Bga\GameFramework\UserException;
use Bga\Games\Tanimos\Game;
use Bga\Games\Tanimos\Geo\Geo;

class DraftPiece extends GameState
{
    function __construct(protected Game $game)
    {
        parent::__construct($game, id: 20, type: StateType::ACTIVE_PLAYER);
    }

    public function getArgs(): array
    {
        return [
            'chooseReplacement' => $this->game->supplyMode() === Game::SUPPLY_CHOOSE,
            'supplyMode' => $this->game->supplyMode(),
            'setup' => count($this->game->getPieces('board')) === 0,
        ];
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
    public function actDraft(
        #[IntParam(min: 1, max: Game::OFFER_SIZE)] int $slot,
        #[StringParam(enum: ['S', 'M', 'L', 'Q', 'P', 'X'])] string $replacement,
        int $activePlayerNo,
    ) {
        if (count($this->game->getPieces('cache', $activePlayerNo)) >= Game::CACHE_SIZE) {
            throw new UserException(clienttranslate('Your cache is full'));
        }
        $taken = $this->game->getPieces('offer', $slot)[0] ?? null;
        if ($taken === null) {
            throw new UserException(clienttranslate('There is no shape there'));
        }
        $mode = $this->game->supplyMode();
        if ($mode === Game::SUPPLY_CHOOSE && !isset(Geo::DEFS[$replacement])) {
            throw new UserException(clienttranslate('Choose the shape that replaces the one you took'));
        }
        $this->bga->db->execute("UPDATE `piece` SET `piece_location` = 'cache', `piece_arg` = ? WHERE `piece_id` = ?", [$activePlayerNo, $taken['id']]);

        if ($mode === Game::SUPPLY_PICK2) {
            // The slot stays empty until the player has chosen between two random shapes.
            $this->bga->globals->set('refill', ['slot' => $slot, 'types' => [$this->game->randomPieceType(), $this->game->randomPieceType()]]);
            $this->bga->notify->all('pieceTaken', clienttranslate('${player_name} takes a ${piece_name}'), [
                'playerNo' => $activePlayerNo,
                'pieceType' => $taken['t'],
                'pieceId' => $taken['id'],
                'slot' => $slot,
            ]);
            return ChooseRefill::class;
        }

        // In the random and bag modes the client's choice is ignored.
        if ($mode === Game::SUPPLY_RANDOM) {
            $replacement = $this->game->randomPieceType();
        } elseif ($mode === Game::SUPPLY_BAG) {
            $replacement = $this->game->drawFromBag();
        }
        $new = $this->game->createPiece($replacement, 'offer', $slot);
        $this->bga->notify->all('pieceDrafted', clienttranslate('${player_name} takes a ${piece_name}; a ${new_piece_name} replaces it'), [
            'playerNo' => $activePlayerNo,
            'pieceType' => $taken['t'],
            'newPieceType' => $replacement,
            'pieceId' => $taken['id'],
            'slot' => $slot,
            'newPiece' => $new,
            'bag' => $this->game->bagCounts(),
        ]);
        return NextPlayer::class;
    }

    function zombie(int $playerNo)
    {
        // Take a shape that one of the player's goals uses, if there is one on offer.
        $wanted = [];
        foreach ($this->game->goalsInHand($playerNo) as $id) {
            foreach (Game::goalDef($id)['pieces'] as $p) {
                $wanted[$p[0]] = true;
            }
        }
        $offer = $this->game->getPieces('offer');
        $good = array_values(array_filter($offer, fn ($p) => isset($wanted[$p['t']])));
        $pick = $this->getRandomZombieChoice($good ?: $offer);
        $types = array_keys($wanted) ?: Geo::TYPES;
        return $this->actDraft($pick['arg'], (string) $this->getRandomZombieChoice($types), $playerNo);
    }
}
