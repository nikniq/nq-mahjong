<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Coins;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CoinTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_players_start_with_coins_and_see_them_on_the_table(): void
    {
        $user = User::factory()->create();
        $this->assertSame(10000, $user->fresh()->coins);
        $this->actingAs($user)->get('/classic')->assertOk()->assertSee('"balance":10000', false)->assertSee('10,000 coins');
    }

    public function test_server_computes_payouts_from_the_hand_result(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user);

        // 3 faan, won on a discard at the 10/pt table: 10 × 2³ × 4.
        $this->postJson('/coins/hand', ['table' => 'bamboo', 'role' => 'win', 'faan' => 3, 'self' => false])
            ->assertOk()->assertJson(['amount' => 320, 'balance' => 10320]);
        // Self-drawn: everyone pays 2×, so 6× in total.
        $this->postJson('/coins/hand', ['table' => 'bamboo', 'role' => 'win', 'faan' => 1, 'self' => true])
            ->assertJson(['amount' => 120, 'balance' => 10440]);
        // Threw the winning tile: pay 4×.
        $this->postJson('/coins/hand', ['table' => 'jade', 'role' => 'discarder', 'faan' => 2, 'self' => false])
            ->assertJson(['amount' => -800, 'balance' => 9640]);
        // Payouts stop doubling at the faan cap.
        $this->assertSame(Coins::amount('bamboo', 'win', 8, false), Coins::amount('bamboo', 'win', 13, false));

        $this->assertSame(3, $user->coinTransactions()->count());
        // Abandoning a hand costs a flat 160 at the 10/pt table, whatever faan is claimed.
        $this->postJson('/coins/hand', ['table' => 'bamboo', 'role' => 'forfeit', 'faan' => 0, 'self' => false])
            ->assertJson(['amount' => -160, 'balance' => 9480]);
        $this->assertSame('forfeit', $user->coinTransactions()->latest('id')->first()->reason);
        $this->postJson('/coins/hand', ['table' => 'bamboo', 'role' => 'win', 'faan' => 1, 'self' => false, 'amount' => 999999])
            ->assertJson(['amount' => 80, 'balance' => 9560]);
        $this->postJson('/coins/hand', ['table' => 'casino', 'role' => 'win', 'faan' => 1, 'self' => false])->assertUnprocessable();
    }

    public function test_balances_never_go_negative(): void
    {
        $user = User::factory()->create();
        $user->forceFill(['coins' => 100])->save();
        $this->actingAs($user)->postJson('/coins/hand', ['table' => 'dragon', 'role' => 'discarder', 'faan' => 8, 'self' => false])
            ->assertJson(['balance' => 0]);
        $this->assertSame(-100, (int) $user->coinTransactions()->first()->amount);
    }

    public function test_daily_bonus_once_per_day(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user)->postJson('/coins/daily')->assertOk()->assertJson(['balance' => 11000]);
        $this->postJson('/coins/daily')->assertUnprocessable();
        $this->travel(1)->days();
        $this->postJson('/coins/daily')->assertOk()->assertJson(['balance' => 12000]);
    }

    public function test_guests_cannot_post_coins_and_coin_leaderboard_lists_players(): void
    {
        $this->postJson('/coins/hand', ['table' => 'bamboo', 'role' => 'win', 'faan' => 1, 'self' => false])->assertUnauthorized();

        $rich = User::factory()->create(['name' => 'Rich Ren']);
        Coins::apply($rich, 5000, 'win', 'bamboo', 4);
        $idle = User::factory()->create(['name' => 'Idle Ivy']);
        Coins::apply($idle, 1000, 'daily');

        $this->get('/leaderboard?layout=coins')->assertOk()->assertSee('Rich Ren')->assertSee('15,000')->assertDontSee('Idle Ivy');
    }
}
