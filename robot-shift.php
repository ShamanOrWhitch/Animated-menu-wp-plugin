<?php
/**
 * 0.10.0: роботы, которые играют на самом сайте, без чьего-либо компьютера.
 * У хостинга нет выхода наружу, поэтому цены раз в четверть часа приносит GitHub (расписание в ShamanOrWhitch/TRoBot, .github/workflows/shift.yml).
 * Ключа или пароля для этого нет нигде: каждый запуск GitHub подписывает сам, здесь проверяется подпись, кто звал и откуда.
 * Деньги учебные. Ключей биржи и кошельков тут нет и быть не должно.
 */
defined('ABSPATH') || exit;

final class WYA_Robot_Shift {
    const REPO = 'ShamanOrWhitch/TRoBot', FLOW = 'ShamanOrWhitch/TRoBot/.github/workflows/shift.yml@refs/heads/main', ISS = 'https://token.actions.githubusercontent.com', BUDGET = 18, NODES = ['/usr/local/node22/bin/node', '/usr/local/node24/bin/node'];

    public static function start(): void { add_action('rest_api_init', [self::class, 'routes']); }
    public static function routes(): void {
        register_rest_route('trobot/v1', '/shift', ['methods' => 'POST', 'callback' => [self::class, 'run'], 'permission_callback' => [self::class, 'signed']]);
        register_rest_route('trobot/v1', '/keep', ['methods' => 'POST', 'callback' => [self::class, 'keep'], 'permission_callback' => [self::class, 'render']]);
    }
    /** Только сервис на Render, не GitHub: у него память настоящего Тробота. */
    public static function render(WP_REST_Request $r) {
        $why = self::check((string) $r->get_header('x_trobot_pass'), [], time(), self::clock()); return $why === '' ? true : new WP_Error('trobot_keep', 'Не та дверь: ' . $why, ['status' => 403]);
    }
    /** 0.18.0: память Тробота, который живёт на Render. Она заперта его ключом, сайт прочесть её не может. Пишет только тот, чья очередь: старая копия сервиса после перезапуска получает отказ. */
    public static function keep(WP_REST_Request $r): WP_REST_Response {
        global $wpdb; $t = $wpdb->options; $n = 'wya_robot_memory'; $do = (string) $r['do'];
        $get = static function () use ($wpdb, $t, $n) { return (string) $wpdb->get_var($wpdb->prepare("SELECT option_value FROM $t WHERE option_name = %s", $n)); };
        if ($do === 'take') {
            $wpdb->query($wpdb->prepare("INSERT IGNORE INTO $t (option_name, option_value, autoload) VALUES (%s, %s, 'no')", $n, '0|'));
            for ($i = 0; $i < 5; $i++) {
                $was = $get(); $p = explode('|', $was, 2); $turn = (int) $p[0]; $blob = $p[1] ?? '';
                $done = $wpdb->query($wpdb->prepare("UPDATE $t SET option_value = %s WHERE option_name = %s AND option_value = %s", ($turn + 1) . '|' . $blob, $n, $was)); if ($done === 1) { if ($blob !== '') update_option('wya_robot_memory_before', $blob, false); return self::say(['turn' => $turn + 1, 'blob' => $blob === '' ? null : $blob]); }
            }
            return self::said(['error' => 'занято'], 503);
        }
        $turn = (int) $r['turn']; $blob = $r['blob']; if ($do !== 'put' || $turn < 1 || !is_string($blob) || strlen($blob) > 900000 || !preg_match('~^[A-Za-z0-9+/]+=*$~D', $blob)) return self::said(['error' => 'не читается'], 400);
        $done = $wpdb->query($wpdb->prepare("UPDATE $t SET option_value = %s WHERE option_name = %s AND option_value LIKE %s", $turn . '|' . $blob, $n, $turn . '|%')); if ($done === 1) return self::say(['kept' => true]);
        return (int) $get() === $turn ? self::said(['error' => 'не записалось'], 503) : self::said(['error' => 'очередь ушла'], 409);
    }
    private static function said(array $x, int $code): WP_REST_Response { $r = self::say($x); $r->set_status($code); return $r; }
    public static function signed(WP_REST_Request $r) {
        $why = self::check((string) $r->get_header('x_trobot_pass'), self::keys(), time(), self::clock());
        return $why === '' ? true : new WP_Error('trobot_shift', 'Не та дверь: ' . $why, ['status' => 403]);
    }
    private static function keys(): array {
        $k = get_option('wya_robot_keys'); if (is_array($k) && $k) return $k;
        $x = json_decode((string) file_get_contents(WYA_MENU_PATH . 'robot/github-keys.json'), true); return is_array($x['keys'] ?? null) ? $x['keys'] : [];
    }
    /** Открытая половина ключа будильника на Render; тайная придумана там же и никому не показана. Пусто: будильника нет. */
    private static function clock(): string { $x = json_decode((string) @file_get_contents(WYA_MENU_PATH . 'robot/clock-key.json'), true); return is_string($x['x'] ?? null) ? $x['x'] : ''; }
    private static function raw(string $s): string { return (string) base64_decode(strtr($s, '-_', '+/') . str_repeat('=', (4 - strlen($s) % 4) % 4), true); }
    private static function der(int $tag, string $s): string { $n = strlen($s); $l = $n < 128 ? chr($n) : (static function ($n) { $b = ltrim(pack('N', $n), "\0"); return chr(128 | strlen($b)) . $b; })($n); return chr($tag) . $l . $s; }
    /** Открытый ключ RSA из двух чисел, как его печатает GitHub. */
    private static function pem(array $k): string {
        $int = static function (string $b) { $b = ltrim($b, "\0"); return self::der(2, (ord($b[0] ?? "\0") > 127 ? "\0" : '') . $b); };
        $n = self::raw((string) ($k['n'] ?? '')); $e = self::raw((string) ($k['e'] ?? '')); if (strlen($n) < 256 || $e === '') return '';
        $s = self::der(0x30, self::der(0x30, "\x06\x09\x2a\x86\x48\x86\xf7\x0d\x01\x01\x01\x05\x00") . self::der(3, "\0" . self::der(0x30, $int($n) . $int($e))));
        return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($s), 64, "\n") . "-----END PUBLIC KEY-----\n";
    }
    /** Пустая строка, если пропуск настоящий; иначе почему нет. */
    public static function check(string $jwt, array $keys, int $now, string $clock = ''): string {
        $p = explode('.', $jwt); if (count($p) !== 3 || strlen($jwt) > 8000) return 'нет пропуска';
        $h = json_decode(self::raw($p[0]), true); $c = json_decode(self::raw($p[1]), true); if (!is_array($h) || !is_array($c)) return 'пропуск не читается';
        if (($h['alg'] ?? '') === 'EdDSA' && ($h['kid'] ?? '') === 'render') {
            $open = self::raw($clock); $sig = self::raw($p[2]); if ($clock === '' || strlen($open) !== 32 || strlen($sig) !== 64 || !function_exists('sodium_crypto_sign_verify_detached')) return 'незнакомая подпись';
            if (!sodium_crypto_sign_verify_detached($sig, $p[0] . '.' . $p[1], $open)) return 'подпись не сошлась';
            if (($c['iss'] ?? '') !== 'trobot-render' || ($c['aud'] ?? '') !== home_url('/trobot/')) return 'пропуск выписан не для этого';
            $exp = (int) ($c['exp'] ?? 0); return $exp < $now - 30 || $exp > $now + 600 || (int) ($c['nbf'] ?? 0) > $now + 120 ? 'пропуск просрочен' : '';
        }
        if (($h['alg'] ?? '') !== 'RS256') return 'пропуск не читается';
        $key = null; foreach ($keys as $k) if (is_array($k) && ($k['kid'] ?? null) === ($h['kid'] ?? '')) $key = $k; if (!$key || !($pem = self::pem($key))) return 'незнакомая подпись';
        if (openssl_verify($p[0] . '.' . $p[1], self::raw($p[2]), $pem, OPENSSL_ALGO_SHA256) !== 1) return 'подпись не сошлась';
        if (($c['iss'] ?? '') !== self::ISS || ($c['aud'] ?? '') !== home_url('/trobot/') || ($c['repository'] ?? '') !== self::REPO || ($c['job_workflow_ref'] ?? '') !== self::FLOW) return 'пропуск выписан не для этого';
        if ((int) ($c['exp'] ?? 0) < $now - 30 || (int) ($c['nbf'] ?? 0) > $now + 120) return 'пропуск просрочен';
        return '';
    }

    public static function dir(): string { $u = wp_upload_dir(null, false); $d = $u['basedir'] . '/trobot-market'; if (!is_dir($d)) wp_mkdir_p($d); return $d; }
    private static function index(): array { $x = json_decode((string) @file_get_contents(self::dir() . '/index.json'), true); return is_array($x) ? $x : []; }
    /** Монеты всех работающих роботов и те, что открывают первыми. */
    private static function coins(): array {
        global $wpdb; $all = array_fill_keys(['XRPUSDT', 'SOLUSDT', 'DOGEUSDT', 'ETCUSDT', 'ADAUSDT'], 1);
        foreach ($wpdb->get_col('SELECT live FROM ' . WYA_Robot_Cabinet::people() . ' WHERE work = 1 LIMIT 3000') as $s) {
            $x = json_decode($s, true); foreach (array_merge([$x['config']['symbol'] ?? ''], (array) ($x['coins'] ?? []), array_keys((array) ($x['brokers'] ?? []))) as $c) if (is_string($c) && preg_match('/^[A-Z0-9]{2,16}USDT$/', $c) && count($all) < 60) $all[$c] = 1;
        }
        return array_keys($all);
    }
    /** @return array{0:?array,1:string} ответ и чем не понравился */
    private static function node(array $args, string $in, int $seconds): array {
        $bin = ''; foreach (self::NODES as $n) if (is_executable($n)) { $bin = $n; break; } if ($bin === '' || !function_exists('proc_open')) return [null, 'на сайте нет Node'];
        $i = tmpfile(); $o = tmpfile(); $e = tmpfile(); fwrite($i, $in); rewind($i);
        $p = proc_open(array_merge([$bin, '--max-old-space-size=384', WYA_MENU_PATH . 'robot/shift.mjs'], $args), [$i, $o, $e], $pipes, null, ['PATH' => '/usr/bin:/bin', 'TZ' => 'UTC']); if (!is_resource($p)) return [null, 'Node не запустился'];
        $till = microtime(true) + $seconds; $code = -1; while (true) { $s = proc_get_status($p); if (!$s['running']) { $code = $s['exitcode']; break; } if (microtime(true) > $till) { proc_terminate($p, 9); break; } usleep(20000); }
        proc_close($p); rewind($o); rewind($e); $x = json_decode((string) stream_get_contents($o), true, 60); return $code === 0 && is_array($x) ? [$x, ''] : [null, $code === -1 ? 'слишком долго' : substr((string) stream_get_contents($e), 0, 200)];
    }

    public static function run(WP_REST_Request $r): WP_REST_Response {
        global $wpdb; WYA_Robot_Cabinet::tables(); $people = WYA_Robot_Cabinet::people(); $index = self::index();
        if ($r['ask']) { $need = []; foreach (self::coins() as $s) $need[$s] = ['q' => $index[$s]['q'] ?? 0, 'd' => $index[$s]['d'] ?? 0, 'rules' => isset($index[$s]['rules']) || is_file(WYA_MENU_PATH . 'robot/history/' . $s . '.json')]; return self::say(['pair' => $index['POLISATLAS']['p'] ?? 0, 'coins' => $need, 'robots' => (int) $wpdb->get_var("SELECT COUNT(*) FROM $people WHERE work = 1")]); }
        // Двое сразу одну игру не двигают.
        $lock = (int) get_option('wya_robot_lock'); if ($lock > time() - 60) return self::say(['moved' => 0, 'left' => 0, 'notes' => ['уже идёт']]); update_option('wya_robot_lock', time(), false);
        $from = microtime(true); $notes = []; $moved = 0;
        if (!$r['more']) {
            $fresh = []; foreach (($r['keys']['keys'] ?? []) as $k) if (is_array($k) && ($k['kty'] ?? '') === 'RSA' && self::pem($k) !== '') $fresh[] = ['kid' => (string) $k['kid'], 'n' => $k['n'], 'e' => $k['e']]; if (count($fresh) > 1 && count($fresh) <= 12) update_option('wya_robot_keys', $fresh, false);
            [$x, $why] = self::node(['join', self::dir()], wp_json_encode(['q' => (object) ($r['q'] ?: []), 'd' => (object) ($r['d'] ?: []), 'rules' => (object) ($r['rules'] ?: []), 'p' => array_values((array) ($r['p'] ?: []))]), 15); if (!$x) $notes[] = 'свечи: ' . $why; $index = self::index(); update_option('wya_robot_beat', time(), false);
        }
        $bar = 0; foreach ($index as $c) $bar = max($bar, (int) (($c['q'] ?? 0) / 1000) + 900);
        while (microtime(true) - $from < self::BUDGET) {
            $p = $wpdb->get_row($wpdb->prepare("SELECT id, live, live_rev FROM $people WHERE work = 1 AND stepped < %d ORDER BY stepped ASC LIMIT 1", $bar)); if (!$p) break;
            [$x, $why] = self::node(['step', self::dir(), WYA_MENU_PATH . 'robot/history', (string) ($bar * 1000)], $p->live, 12); $live = is_string($x['saved'] ?? null) ? $x['saved'] : null;
            if ($live && ($x['lived'] ?? 0) > 0) { $n = $wpdb->query($wpdb->prepare("UPDATE $people SET live = %s, live_rev = live_rev + 1, work = %d, stepped = %d WHERE id = %d AND live_rev = %d", $live, !empty($x['running']) ? 1 : 0, $bar, $p->id, $p->live_rev)); if ($n) $moved++; continue; }   // если человек в этот миг что-то нажал, его слово новее: пойдёт со следующего раза
            $wpdb->update($people, ['stepped' => $bar], ['id' => $p->id], ['%d'], ['%d']); if (!$x || !empty($x['note'])) $notes[] = '№' . $p->id . ' ' . ($x['note'] ?? $why);
        }
        delete_option('wya_robot_lock'); return self::say(['moved' => $moved, 'left' => (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM $people WHERE work = 1 AND stepped < %d", $bar)), 'notes' => array_slice($notes, 0, 10)]);
    }
    private static function say(array $x): WP_REST_Response { $r = new WP_REST_Response($x); $r->header('Cache-Control', 'no-store, private'); return $r; }
}
