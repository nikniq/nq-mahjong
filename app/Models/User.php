<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password', 'remember_token', 'nikniq_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /** New players start with this many play-money coins (matches the column default). */
    protected $attributes = ['coins' => 10000];

    /** Admins are flagged in the database, or listed in ADMIN_EMAILS for bootstrapping. */
    public function isAdmin(): bool
    {
        return (bool) $this->is_admin
            || in_array(strtolower($this->email), config('mahjong.admin_emails'), true);
    }

    public function coinTransactions(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(CoinTransaction::class);
    }

    public function scores(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Score::class);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'nikniq_token' => 'encrypted',
            'nikniq_token_expires_at' => 'datetime',
            'is_admin' => 'boolean',
            'coins' => 'integer',
            'coins_claimed_on' => 'date',
        ];
    }
}
