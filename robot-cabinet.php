<?php
/**
 * 0.8.0: личный кабинет Тробота. Логин и пароль, больше ничего: ни почты, ни телефона, ни кошелька, ни ключей биржи.
 * Хранится только игра на учебные деньги, чтобы она открывалась и на другом компьютере. Это не учётная запись WordPress:
 * входа на сайт она не даёт. Пароль лежит только отпечатком password_hash, вход держится на случайном ключе в cookie HttpOnly.
 */
defined('ABSPATH') || exit;

final class WYA_Robot_Cabinet {
    const DB = '2', COOKIE = 'trobot_cabinet', DAYS = 60, MOST = 3000000, LIVE = 900000, PEOPLE = 20000;

    public static function start(): void {
        add_action('rest_api_init', [self::class, 'routes']);
    }
    public static function people(): string { global $wpdb; return $wpdb->prefix . 'wya_robot_people'; }
    private static function doors(): string { global $wpdb; return $wpdb->prefix . 'wya_robot_doors'; }

    /** Таблицы делаются сами при первом обращении к кабинету. */
    public static function tables(): void {
        if (get_option('wya_robot_db') === self::DB) return;
        global $wpdb; $c = $wpdb->get_charset_collate();
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta('CREATE TABLE ' . self::people() . " (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  login varchar(64) NOT NULL,
  pass varchar(255) NOT NULL,
  game longtext NOT NULL,
  rev bigint(20) unsigned NOT NULL DEFAULT 0,
  made bigint(20) unsigned NOT NULL DEFAULT 0,
  seen bigint(20) unsigned NOT NULL DEFAULT 0,
  live longtext NOT NULL,
  live_rev bigint(20) unsigned NOT NULL DEFAULT 0,
  work tinyint(1) unsigned NOT NULL DEFAULT 0,
  stepped bigint(20) unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY  (id),
  UNIQUE KEY login (login),
  KEY work (work,stepped)
) $c;");
        dbDelta('CREATE TABLE ' . self::doors() . " (
  door char(64) NOT NULL,
  person bigint(20) unsigned NOT NULL,
  until bigint(20) unsigned NOT NULL,
  PRIMARY KEY  (door),
  KEY person (person)
) $c;");
        update_option('wya_robot_db', self::DB, false);
    }

    public static function routes(): void {
        foreach (['join', 'login', 'logout', 'password', 'forget'] as $do) {
            register_rest_route('trobot/v1', '/' . $do, ['methods' => 'POST', 'callback' => [self::class, $do], 'permission_callback' => [self::class, 'ours']]);
        }
        register_rest_route('trobot/v1', '/live', [
            ['methods' => 'GET', 'callback' => [self::class, 'live'], 'permission_callback' => [self::class, 'ours']],
            ['methods' => 'POST', 'callback' => [self::class, 'drive'], 'permission_callback' => [self::class, 'ours']],
        ]);
        register_rest_route('trobot/v1', '/game', [
            ['methods' => 'GET', 'callback' => [self::class, 'game'], 'permission_callback' => [self::class, 'ours']],
            ['methods' => 'POST', 'callback' => [self::class, 'save'], 'permission_callback' => [self::class, 'ours']],
        ]);
    }

    /** Чужая страница такой заголовок поставить не может: браузер сначала спросит разрешения, а сайт его не даёт. */
    public static function ours(WP_REST_Request $r) {
        if ($r->get_header('x_trobot') !== '1') return new WP_Error('trobot_door', 'Не та дверь', ['status' => 403]);
        $from = (string) $r->get_header('origin'); $home = wp_parse_url(home_url(), PHP_URL_HOST);
        if ($from !== '' && wp_parse_url($from, PHP_URL_HOST) !== $home) return new WP_Error('trobot_door', 'Не та дверь', ['status' => 403]);
        self::tables(); return true;
    }
    private static function no(string $say, int $status = 400): WP_REST_Response { return self::say(['error' => $say], $status); }
    private static function say(array $x, int $status = 200): WP_REST_Response { $r = new WP_REST_Response($x, $status); $r->header('Cache-Control', 'no-store, private'); return $r; }

    /** Счётчик попыток: сам адрес посетителя не хранится, только его отпечаток, и тот на четверть часа. */
    private static function often(string $what, int $most, int $seconds, bool $count = true): bool {
        $k = 'trb_' . substr(hash_hmac('sha256', $what, wp_salt('nonce')), 0, 32); $n = (int) get_transient($k);
        if ($n >= $most) return true; if ($count) set_transient($k, $n + 1, $seconds); return false;
    }
    private static function where(): string { return (string) ($_SERVER['REMOTE_ADDR'] ?? ''); }
    private static function login_of($x): string { $s = trim((string) (is_scalar($x) ? $x : '')); return function_exists('mb_strtolower') ? mb_strtolower($s, 'UTF-8') : strtolower($s); }
    private static function pass_of($x): string { return is_string($x) ? $x : ''; }
    private static function bad_pass(string $p, string $login): string {
        $n = function_exists('mb_strlen') ? mb_strlen($p, 'UTF-8') : strlen($p);
        if ($n < 8) return 'Пароль: не короче 8 знаков'; if (strlen($p) > 72) return 'Пароль слишком длинный';
        if (self::login_of($p) === $login || preg_match('/^(.)\1+$/u', $p) || in_array(strtolower($p), ['12345678', '123456789', '1234567890', 'password', 'qwertyui', 'qwerty123', '11111111'], true)) return 'Такой пароль угадают сразу. Придумай другой';
        return '';
    }

    private static function open_door(int $person): void {
        global $wpdb; $key = bin2hex(random_bytes(32)); $until = time() + self::DAYS * DAY_IN_SECONDS;
        $wpdb->query($wpdb->prepare('DELETE FROM ' . self::doors() . ' WHERE until < %d', time()));
        $wpdb->insert(self::doors(), ['door' => hash('sha256', $key), 'person' => $person, 'until' => $until], ['%s', '%d', '%d']);
        self::cookie($key, $until);
    }
    private static function cookie(string $v, int $until): void {
        setcookie(self::COOKIE, $v, ['expires' => $until, 'path' => '/', 'secure' => is_ssl(), 'httponly' => true, 'samesite' => 'Strict']);
    }
    private static function key(): string { $k = $_COOKIE[self::COOKIE] ?? ''; return is_string($k) && preg_match('/^[a-f0-9]{64}$/', $k) ? hash('sha256', $k) : ''; }
    private static function who() {
        global $wpdb; $k = self::key(); if ($k === '') return null;
        return $wpdb->get_row($wpdb->prepare('SELECT p.* FROM ' . self::doors() . ' d JOIN ' . self::people() . ' p ON p.id = d.person WHERE d.door = %s AND d.until > %d', $k, time()));
    }
    private static function card($p): array { return ['login' => $p->login, 'rev' => (int) $p->rev, 'game' => $p->game === '' ? null : $p->game] + self::robot($p); }
    /** Робот, который играет на сайте: его игра, её номер, работает ли и до какого часа дожил. beat: когда в последний раз приносили цены. */
    private static function robot($p): array { return ['live' => $p->live === '' ? null : $p->live, 'liveRev' => (int) $p->live_rev, 'work' => (int) $p->work === 1, 'stepped' => (int) $p->stepped, 'beat' => (int) get_option('wya_robot_beat')]; }
    /** null - не игра. */
    private static function lively($s): ?array { if (!is_string($s) || strlen($s) > self::LIVE) return null; $x = json_decode($s, true, 40); return is_array($x) && is_array($x['config'] ?? null) && is_array($x['coins'] ?? null) ? $x : null; }
    public static function live(WP_REST_Request $r): WP_REST_Response {
        $p = self::who(); if (!$p) return self::say(['login' => null]); $x = self::robot($p); if ((int) $r['rev'] === (int) $p->live_rev) unset($x['live']); return self::say(['login' => $p->login] + $x);
    }
    /** Человек что-то нажал: его игра ложится поверх той, которую он видел. Если робот за это время сходил, пульт сначала возьмёт свежую. */
    public static function drive(WP_REST_Request $r): WP_REST_Response {
        global $wpdb; $p = self::who(); if (!$p) return self::no('Войди в кабинет заново', 401); $x = self::lively($r['live']); if (!$x) return self::no('Игра не читается или слишком большая');
        if (self::often('live' . $p->id, 200, 300)) return self::no('Слишком часто', 429);
        $n = $wpdb->query($wpdb->prepare('UPDATE ' . self::people() . ' SET live = %s, live_rev = live_rev + 1, work = %d, stepped = 0, seen = %d WHERE id = %d AND live_rev = %d', $r['live'], (($x['config']['running'] ?? false) === true || ($x['flow']['config']['running'] ?? false) === true) ? 1 : 0, time(), $p->id, (int) $r['rev']));
        return $n ? self::say(['liveRev' => (int) $r['rev'] + 1]) : self::say(['error' => 'Робот на сайте ушёл вперёд'] + self::robot($p), 409);
    }

    public static function join(WP_REST_Request $r): WP_REST_Response {
        global $wpdb; $login = self::login_of($r['login']); $pass = self::pass_of($r['pass']);
        if (!preg_match('/^[\p{L}\p{N}_.-]{3,24}$/u', $login)) return self::no('Логин: от 3 до 24 букв, цифр, точек, чёрточек');
        if ($bad = self::bad_pass($pass, $login)) return self::no($bad);
        if (self::often('join' . self::where(), 6, HOUR_IN_SECONDS)) return self::no('Слишком много новых кабинетов подряд. Подожди час', 429);
        if ((int) $wpdb->get_var('SELECT COUNT(*) FROM ' . self::people()) >= self::PEOPLE) return self::no('Мест больше нет', 503);
        $game = self::pack($r['game']); if ($game === null) return self::no('Игра не читается или слишком большая'); $live = (string) ($r['live'] ?? ''); $alive = $live === '' ? null : self::lively($live); if ($live !== '' && !$alive) return self::no('Игра не читается или слишком большая');
        $was = $wpdb->suppress_errors(true);
        $ok = $wpdb->insert(self::people(), ['login' => $login, 'pass' => password_hash($pass, PASSWORD_DEFAULT), 'game' => $game, 'rev' => 1, 'made' => time(), 'seen' => time(), 'live' => $live, 'live_rev' => 1, 'work' => (($alive['config']['running'] ?? false) === true || ($alive['flow']['config']['running'] ?? false) === true) ? 1 : 0, 'stepped' => 0], ['%s', '%s', '%s', '%d', '%d', '%d', '%s', '%d', '%d', '%d']);
        $wpdb->suppress_errors($was); if (!$ok) return self::no('Такой логин уже занят', 409);
        self::open_door((int) $wpdb->insert_id); return self::say(['login' => $login, 'rev' => 1, 'liveRev' => 1]);
    }
    public static function login(WP_REST_Request $r): WP_REST_Response {
        global $wpdb; $login = self::login_of($r['login']); $pass = self::pass_of($r['pass']); $a = 'in' . self::where(); $b = 'who' . $login;
        if (self::often($a, 20, 900, false) || self::often($b, 10, 900, false)) return self::no('Слишком много попыток. Подожди четверть часа', 429);
        $p = $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . self::people() . ' WHERE login = %s', $login));
        // Для незнакомого логина считается такой же отпечаток: по времени ответа не узнать, есть ли такой человек.
        if ($p) $ok = strlen($pass) <= 72 && password_verify($pass, $p->pass); else { password_hash('никто', PASSWORD_DEFAULT); $ok = false; }
        if (!$p || !$ok) { self::often($a, 20, 900); self::often($b, 10, 900); return self::no('Логин или пароль не подходит', 403); }
        self::open_door((int) $p->id); return self::say(self::card($p));
    }
    public static function logout(): WP_REST_Response {
        global $wpdb; if ($k = self::key()) $wpdb->delete(self::doors(), ['door' => $k], ['%s']);
        self::cookie('', 1); return self::say(['login' => null]);
    }
    public static function game(): WP_REST_Response { $p = self::who(); return self::say($p ? self::card($p) : ['login' => null]); }

    /** Только учебная игра: известные ячейки, разумный размер. Что внутри, читает лишь браузер самого игрока. */
    private static function pack($g): ?string {
        // Строка хранится как пришла: пустой список остаётся списком, а не превращается в объект.
        if ($g === null || $g === '') return ''; if (!is_string($g) || strlen($g) > self::MOST) return null;
        $x = json_decode($g, true, 40); if (!is_array($x) || !$x) return null;
        foreach ($x as $k => $v) if (!in_array($k, ['online', 'offline', 'tries'], true) || !is_array($v)) return null;
        return $g;
    }
    public static function save(WP_REST_Request $r): WP_REST_Response {
        global $wpdb; $p = self::who(); if (!$p) return self::no('Войди в кабинет заново', 401);
        $game = self::pack($r['game']); if (!$game) return self::no('Игра не читается или слишком большая');
        if (self::often('save' . $p->id, 40, 300)) return self::no('Слишком часто', 429);
        $n = $wpdb->query($wpdb->prepare('UPDATE ' . self::people() . ' SET game = %s, rev = rev + 1, seen = %d WHERE id = %d AND rev = %d', $game, time(), $p->id, (int) $r['rev']));
        return $n ? self::say(['rev' => (int) $r['rev'] + 1]) : self::say(['error' => 'На другом устройстве игра ушла вперёд', 'rev' => (int) $p->rev], 409);
    }
    public static function password(WP_REST_Request $r): WP_REST_Response {
        global $wpdb; $p = self::who(); if (!$p) return self::no('Войди в кабинет заново', 401); $k = 'pw' . $p->id;
        if (self::often($k, 8, 900, false)) return self::no('Слишком много попыток. Подожди четверть часа', 429);
        if (!password_verify(self::pass_of($r['pass']), $p->pass)) { self::often($k, 8, 900); return self::no('Старый пароль не подходит', 403); }
        $new = self::pass_of($r['new']); if ($bad = self::bad_pass($new, $p->login)) return self::no($bad);
        $wpdb->update(self::people(), ['pass' => password_hash($new, PASSWORD_DEFAULT)], ['id' => $p->id], ['%s'], ['%d']);
        $wpdb->delete(self::doors(), ['person' => $p->id], ['%d']); self::open_door((int) $p->id); return self::say(['login' => $p->login]);
    }
    /** Удалить кабинет насовсем, по паролю. */
    public static function forget(WP_REST_Request $r): WP_REST_Response {
        global $wpdb; $p = self::who(); if (!$p) return self::no('Войди в кабинет заново', 401); $k = 'pw' . $p->id;
        if (self::often($k, 8, 900, false)) return self::no('Слишком много попыток. Подожди четверть часа', 429);
        if (!password_verify(self::pass_of($r['pass']), $p->pass)) { self::often($k, 8, 900); return self::no('Пароль не подходит', 403); }
        $wpdb->delete(self::doors(), ['person' => $p->id], ['%d']); $wpdb->delete(self::people(), ['id' => $p->id], ['%d']);
        self::cookie('', 1); return self::say(['login' => null]);
    }
}
