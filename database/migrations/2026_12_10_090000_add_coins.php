<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedBigInteger('coins')->default(10000)->after('is_admin');
            $table->date('coins_claimed_on')->nullable()->after('coins');
        });

        // Ledger of every coin movement, for the admin area and for sorting out disputes.
        Schema::create('coin_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->bigInteger('amount');
            $table->unsignedBigInteger('balance');
            $table->string('reason', 32);
            $table->string('table', 16)->nullable();
            $table->unsignedTinyInteger('faan')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('coin_transactions');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['coins', 'coins_claimed_on']);
        });
    }
};
