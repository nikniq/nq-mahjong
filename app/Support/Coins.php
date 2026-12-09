<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Play-money coins for the 4-player game. Coins can't be bought or cashed out.
 *
 * The browser reports what happened in a hand (who won, how, and for how many faan);
 * the payout is worked out here so a client can't simply name its own amount.
 */
class Coins
{
    /** Your coin change for one hand. $role: win | discarder | paid_self_draw | forfeit | none. */
    public static function amount(string $table, string $role, int $faan, bool $self): int
    {
        $unit = (int) config("mahjong.coins.tables.$table.unit");
        $points = 2 ** max(0, min($faan, (int) config('mahjong.coins.faan_cap')));

        return match ($role) {
            'win' => $unit * $points * ($self ? 6 : 4),
            'discarder' => -$unit * $points * 4,
            'paid_self_draw' => -$unit * $points * 2,
            // Walking out of a coin-table hand mid-way: a flat 3-faan self-draw's worth, whatever the hand.
            'forfeit' => -$unit * 8 * 2,
            default => 0,
        };
    }

    public static function canClaimDaily(User $user): bool
    {
        return ! $user->coins_claimed_on || $user->coins_claimed_on->toDateString() < Mahjong::today();
    }

    /** Apply a change atomically; balances never go below zero. Returns the new balance. */
    public static function apply(User $user, int $amount, string $reason, ?string $table = null, ?int $faan = null): int
    {
        return DB::transaction(function () use ($user, $amount, $reason, $table, $faan) {
            $fresh = User::whereKey($user->id)->lockForUpdate()->first();
            $before = (int) $fresh->coins;
            $balance = max(0, $before + $amount);
            $fresh->forceFill(['coins' => $balance] + ($reason === 'daily' ? ['coins_claimed_on' => Mahjong::today()] : []))->save();
            $fresh->coinTransactions()->create([
                'amount' => $balance - $before,
                'balance' => $balance,
                'reason' => $reason,
                'table' => $table,
                'faan' => $faan,
            ]);
            $user->setRawAttributes($fresh->getAttributes(), true);

            return $balance;
        });
    }

    /** Settings handed to the browser. */
    public static function clientConfig(?User $user): array
    {
        return [
            'start' => (int) config('mahjong.coins.start'),
            'daily' => (int) config('mahjong.coins.daily'),
            'faanCap' => (int) config('mahjong.coins.faan_cap'),
            'tables' => config('mahjong.coins.tables'),
            'user' => $user ? ['balance' => (int) $user->coins, 'canClaim' => self::canClaimDaily($user)] : null,
        ];
    }
}
