@extends('layouts.app')

@section('title', '4-Player Classic Mahjong')
@section('description', 'Play classic four-player mahjong free in your browser against three computer opponents. Chow, pung, kong and call mahjong, Hong Kong style.')
@section('body-class', 'page-classic')
@section('slim-footer', true)

@section('content')
<main class="mj">
    <section class="mj-bar">
        <div class="mj-info"><span id="mj-round">East round</span> · Wall <strong id="mj-wall">0</strong></div>
        <div class="mj-tools">
            <span class="mj-wallet" title="Play money: earned, never bought or cashed out">🪙 <strong id="mj-coins">0</strong></span>
            <button type="button" class="btn btn-gold btn-sm" id="mj-daily" hidden>+{{ number_format(config('mahjong.coins.daily')) }} daily</button>
            <label class="select"><span class="sr-only">Table</span>
                <select id="mj-table-select">
                    <option value="practice">Practice · free</option>
                    @foreach (config('mahjong.coins.tables') as $key => $t)
                        <option value="{{ $key }}" @selected($key === 'bamboo') title="{{ $t['name'] }}: {{ $t['unit'] }} coins per point{{ $t['min'] ? ', needs '.number_format($t['min']).' to sit down' : '' }}">{{ \Illuminate\Support\Str::before($t['name'], ' ') }} · {{ $t['unit'] }}/pt{{ $t['min'] ? ' ('.($t['min'] / 1000).'k+)' : '' }}</option>
                    @endforeach
                </select>
            </label>
            <label class="select"><span class="sr-only">Game length</span>
                <select id="mj-rounds">
                    <option value="1">Quick game</option>
                    <option value="2">Full game</option>
                </select>
            </label>
            <button type="button" class="btn" id="mj-suggest" title="Suggest a discard (H)">Hint</button>
            <details class="menu" id="mj-menu">
                <summary class="btn btn-icon" title="Settings" aria-label="Settings">⚙</summary>
                <div class="menu-panel">
                    <label class="toggle"><input type="checkbox" id="mj-sound"> Sound effects</label>
                    <label class="toggle"><input type="checkbox" id="mj-fast"> Fast opponents</label>
                    <label class="toggle"><input type="checkbox" id="mj-confirm"> Tap twice to discard</label>
                    <label class="toggle"><input type="checkbox" id="mj-chows"> Ask me about chows</label>
                    <hr>
                    <p class="menu-note">Keys: ← → pick a tile · Enter discard · H hint · W mahjong · P pung · K kong · C chow · Space pass</p>
                </div>
            </details>
            <button type="button" class="btn btn-icon" id="mj-help-btn" aria-label="How to play" title="How to play">?</button>
            <button type="button" class="btn btn-gold" id="mj-new">New game</button>
        </div>
    </section>

    <section class="mj-table" aria-label="Mahjong table">
        @foreach ([2 => 'top', 3 => 'left', 1 => 'right'] as $i => $pos)
            <div class="mj-player mj-{{ $pos }}" id="mj-p{{ $i }}">
                <div class="mj-name"></div>
                <div class="mj-hidden"></div>
                <div class="mj-melds"></div>
                <div class="mj-call" aria-live="polite"></div>
            </div>
        @endforeach

        <div class="mj-center">
            <div class="mj-pond mj-pond-top" id="mj-pond2"></div>
            <div class="mj-pond mj-pond-left" id="mj-pond3"></div>
            <div class="mj-compass"><span id="mj-round-wind">東</span><small>round</small></div>
            <div class="mj-pond mj-pond-right" id="mj-pond1"></div>
            <div class="mj-pond mj-pond-bottom" id="mj-pond0"></div>
        </div>

        <div class="mj-player mj-bottom mj-me" id="mj-p0">
            <div class="mj-name"></div>
            <div class="mj-melds"></div>
            <div class="mj-call" aria-live="polite"></div>
        </div>
    </section>

    <section class="mj-dock">
        <p class="mj-log" id="mj-log" aria-live="polite"></p>
        <p class="mj-status"><span id="mj-status"></span> <span class="mj-waits" id="mj-waits" hidden></span></p>
        <div class="mj-actions" id="mj-actions"></div>
        <div class="mj-hand" id="mj-hand" aria-label="Your hand"></div>
    </section>
</main>

<dialog class="modal mj-modal" id="mj-result"><div id="mj-result-body"></div><div class="modal-actions"><button type="button" class="btn btn-gold" id="mj-next">Next hand</button></div></dialog>

<dialog class="modal modal-help mj-modal" id="mj-help" aria-labelledby="mj-help-title">
    <h2 id="mj-help-title">4-player mahjong</h2>
    <p class="muted">You against three computer players. Hong Kong-style rules, lightly simplified.</p>
    <ol class="help-steps">
        <li><strong>Build a winning hand</strong>Four sets plus a pair (14 tiles). A set is a <b>chow</b> (run of three in one suit, like 4-5-6 Bamboo), a <b>pung</b> (three identical) or a <b>kong</b> (four identical).</li>
        <li><strong>Draw, then discard</strong>On your turn you draw a tile, then click one in your hand to throw away. Your newest tile sits on the right.</li>
        <li><strong>Claim discards</strong>Grab another player's discard to finish a pung or kong, or a chow from the player on your left (the one before you). Buttons appear when you can.</li>
        <li><strong>Call Mahjong!</strong>When a draw or discard completes your hand, hit <b>Mahjong!</b> You need at least 1 faan (point) to win.</li>
    </ol>
    <h3>Scoring (faan)</h3>
    <dl class="breakdown mj-faan">
        <div><dt>Self-drawn · concealed hand · no flowers · each own flower/season</dt><dd>1 each</dd></div>
        <div><dt>Dragon pung · seat wind pung · round wind pung · all chows</dt><dd>1 each</dd></div>
        <div><dt>All pungs · mixed one suit</dt><dd>3</dd></div>
        <div><dt>Seven pairs</dt><dd>4</dd></div>
        <div><dt>Small three dragons</dt><dd>5</dd></div>
        <div><dt>Pure one suit</dt><dd>7</dd></div>
        <div><dt>Great three dragons</dt><dd>8</dd></div>
        <div><dt>All honours · thirteen orphans</dt><dd>10 (limit)</dd></div>
    </dl>
    <h3>Coins</h3>
    <p class="muted">Every player starts with {{ number_format(config('mahjong.coins.start')) }} play-money coins, plus a free {{ number_format(config('mahjong.coins.daily')) }} every day. Pick a table: each hand's points are paid in coins at that table's rate. Bigger tables need a bigger balance to sit down. Coins are just for fun: they can't be bought, sold or cashed out.</p>
    <p class="muted">Your game is saved as you play, so you can close the tab and come back. Leaving a coin-table hand part-way (new game or switching tables) costs a small forfeit.</p>
    <p class="help-tip">💡 Points double with every faan. A discarder pays 4× for your win; a self-drawn win takes 2× from everyone. Stuck? <b>Hint</b> suggests a discard, and you'll see "Ready!" with your waiting tiles once you're one tile away.</p>
    <div class="modal-actions"><button type="button" class="btn btn-gold" id="mj-help-close">Let's play</button></div>
</dialog>

<div class="toast" id="mj-toast" role="status" aria-live="polite" hidden></div>
@endsection

@push('scripts')
@php
    $classicConfig = [
        'coins' => \App\Support\Coins::clientConfig(auth()->user()),
        'urls' => ['hand' => route('coins.hand'), 'daily' => route('coins.daily'), 'register' => route('register')],
    ];
@endphp
<script>
    window.NQ4 = @json($classicConfig);
</script>
<script src="{{ asset('js/tiles.js') }}?v={{ filemtime(public_path('js/tiles.js')) }}" defer></script>
<script src="{{ asset('js/classic.js') }}?v={{ filemtime(public_path('js/classic.js')) }}" defer></script>
@endpush
