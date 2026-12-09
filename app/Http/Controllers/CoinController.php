<?php

namespace App\Http\Controllers;

use App\Support\Coins;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CoinController extends Controller
{
    /** Settle one finished hand at a coin table. */
    public function hand(Request $request): JsonResponse
    {
        $data = $request->validate([
            'table' => ['required', 'string', Rule::in(array_keys(config('mahjong.coins.tables')))],
            'role' => ['required', Rule::in(['win', 'discarder', 'paid_self_draw', 'forfeit', 'none'])],
            'faan' => ['required', 'integer', 'min:0', 'max:13'],
            'self' => ['required', 'boolean'],
        ]);
        $user = $request->user();
        $amount = Coins::amount($data['table'], $data['role'], $data['faan'], $data['self']);
        $balance = $amount === 0 ? (int) $user->coins
            : Coins::apply($user, $amount, $amount > 0 ? 'win' : ($data['role'] === 'forfeit' ? 'forfeit' : 'loss'), $data['table'], $data['faan']);

        return response()->json(['amount' => $amount, 'balance' => $balance]);
    }

    public function daily(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! Coins::canClaimDaily($user)) {
            return response()->json(['message' => 'Already claimed today. Come back tomorrow!', 'balance' => (int) $user->coins], 422);
        }
        $balance = Coins::apply($user, (int) config('mahjong.coins.daily'), 'daily');

        return response()->json(['amount' => (int) config('mahjong.coins.daily'), 'balance' => $balance]);
    }
}
