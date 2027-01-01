<?php
/**
 * Plugin Name: WalkingYog Animated Space Menu
 * Description: Spatial animated WordPress menu with a central GIF/PNG/MP4, visual focal-point calibration and automatic radial navigation.
 * Version: 0.33.0
 * Author: WalkingYog
 * Text Domain: walkingyog-animated-menu
 */
defined('ABSPATH') || exit;
define('WYA_MENU_VERSION', '0.33.0');
define('WYA_MENU_FILE', __FILE__);
define('WYA_MENU_URL', plugin_dir_url(__FILE__));
define('WYA_MENU_PATH', plugin_dir_path(__FILE__));

require_once WYA_MENU_PATH . 'admin/class-wya-admin.php';
require_once WYA_MENU_PATH . 'robot-cabinet.php';
require_once WYA_MENU_PATH . 'robot-shift.php';
WYA_Robot_Cabinet::start();
WYA_Robot_Shift::start();

final class WalkingYog_Animated_Menu {
    private static ?self $instance = null;

    public static function instance(): self {
        return self::$instance ??= new self();
    }

    private function __construct() {
        add_shortcode('wyg_animated_menu', [$this, 'render_shortcode']);
        add_action('wp_enqueue_scripts', [$this, 'register_assets']);
        add_action('admin_enqueue_scripts', [$this, 'admin_assets']);
        // 0.7.0: Тробот. После состава меню темы (приоритет 100), чтобы она его не отсеяла.
        add_filter('wya_menu_items', [$this, 'robot_item'], 110, 2);
        add_action('parse_request', [$this, 'robot_page']);
    }

    public function register_assets(): void {
        wp_register_style('wya-menu', WYA_MENU_URL . 'assets/css/animated-menu.css', [], WYA_MENU_VERSION);
        wp_register_script('wya-radial-layout', WYA_MENU_URL . 'assets/js/radial-layout.js', [], WYA_MENU_VERSION, true);
        wp_register_script('wya-menu', WYA_MENU_URL . 'assets/js/animated-menu.js', ['wya-radial-layout'], WYA_MENU_VERSION, true);
    }

    public function admin_assets(string $hook): void {
        if (!in_array($hook, ['toplevel_page_walkingyog-animated-menu', 'settings_page_walkingyog-animated-menu'], true)) return;
        wp_enqueue_style('wya-menu-admin', WYA_MENU_URL . 'assets/css/admin.css', [], WYA_MENU_VERSION);
        wp_enqueue_media();
        wp_enqueue_script('wya-menu-admin', WYA_MENU_URL . 'assets/js/admin.js', ['jquery'], WYA_MENU_VERSION, true);
    }

    /** 0.7.0: пункт «Тробот» ведёт на пульт робота-трейдера (учёба на истории, настоящие деньги: Solana и Bybit API), который лежит в самом плагине. */
    public function robot_item($items, $settings = []) {
        $items = is_array($items) ? $items : [];
        if (isset($settings['robot']['enabled']) && !$settings['robot']['enabled']) return $items;
        foreach ($items as $item) {
            if (rtrim((string) wp_parse_url($item['url'] ?? '', PHP_URL_PATH), '/') === rtrim((string) wp_parse_url(home_url('/trobot/'), PHP_URL_PATH), '/')) return $items;
        }
        $items[] = [
            'title' => 'Тробот', 'url' => home_url('/trobot/'), 'description' => 'робот-трейдер · учёба на истории и настоящие деньги · Solana и Bybit API',
            'icon' => WYA_MENU_URL . 'robot/icon.svg', 'preview' => WYA_MENU_URL . 'robot/preview.webp', 'external' => 0, 'new_tab' => 0,
            'enabled' => 1, 'ring' => 0, 'order' => 999,
        ];
        return $items;
    }

    /** Страница /trobot/: готовый пульт из папки robot/, без темы. Сервер хранит только игру тех, у кого есть кабинет. */
    public function robot_page($wp): void {
        if (trim((string) $wp->request, '/') !== 'trobot') return;
        $page = file_get_contents(WYA_MENU_PATH . 'robot/index.html');
        if ($page === false) return;
        $v = '?v=' . WYA_MENU_VERSION;
        $page = preg_replace('/((?:src|href)="[a-z]+\.(?:js|css))"/', '$1' . $v . '"', $page);
        status_header(200);
        header('Content-Type: text/html; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: no-cache, must-revalidate');
        echo str_replace('<head>', '<head><base href="' . esc_url(WYA_MENU_URL . 'robot/') . '">', $page);
        exit;
    }

    /**
     * Дерево веток: [{title, url, description?, new_tab?, children?: [...]}, ...].
     * Настоящие ссылки в DOM — для навигации, поиска и клавиатуры.
     */
    private static function render_tree(array $nodes, int $depth = 0): string {
        if ($depth > 3) return '';
        $out = '<ul class="wya-tree wya-tree--' . $depth . '">';
        foreach ($nodes as $n) {
            if (empty($n['title'])) continue;
            $kids = !empty($n['children']) && is_array($n['children']);
            $out .= '<li class="wya-tree__node' . ($kids ? ' has-kids' : '') . '">';
            if (!empty($n['url'])) {
                $blank = !empty($n['new_tab']);
                $out .= '<a class="wya-tree__link" href="' . esc_url($n['url']) . '"' . ($blank ? ' target="_blank" rel="noopener noreferrer"' : '') . '>';
            } else {
                $out .= '<span class="wya-tree__link is-soon">';
            }
            $out .= '<span class="wya-tree__title">' . esc_html($n['title']) . '</span>';
            if (!empty($n['description'])) {
                $out .= '<span class="wya-tree__desc">' . esc_html($n['description']) . '</span>';
            }
            $out .= !empty($n['url']) ? '</a>' : '</span>';
            if ($kids) $out .= self::render_tree($n['children'], $depth + 1);
            $out .= '</li>';
        }
        return $out . '</ul>';
    }

    public function render_shortcode(array $atts = []): string {
        $settings = WYA_Admin::get_settings();
        $atts = shortcode_atts([
            'class' => '',
            'media' => '',
            'media_type' => '',
            'pivot_x' => '',
            'pivot_y' => '',
        ], $atts, 'wyg_animated_menu');

        if ($atts['media'] !== '') $settings['media']['url'] = esc_url_raw($atts['media']);
        if ($atts['media_type'] !== '') $settings['media']['type'] = sanitize_key($atts['media_type']);
        if ($atts['pivot_x'] !== '') $settings['media']['pivot_x'] = max(0, min(100, (float) $atts['pivot_x']));
        if ($atts['pivot_y'] !== '') $settings['media']['pivot_y'] = max(0, min(100, (float) $atts['pivot_y']));

        /*
         * 0.5.0: themes/plugins may add their own menu items (for example the
         * WalkingYog theme adds "Yoga class" for its /yoga/ page). Each item uses
         * the same keys as an admin item: title, url, description, icon, preview,
         * external, new_tab, enabled, ring, order, children (0.6.0: ветки —
         * дерево [{title, url, description, new_tab, children}], раскрывается при наведении).
         */
        $settings['items'] = apply_filters('wya_menu_items', is_array($settings['items']) ? $settings['items'] : [], $settings);

        if (empty($settings['media']['url']) || empty($settings['items'])) return '';

        $items = array_values(array_filter($settings['items'], static function ($item) {
            return !empty($item['enabled']) && !empty($item['url']) && !empty($item['title']);
        }));
        if (!$items) return '';

        wp_enqueue_style('wya-menu');
        wp_enqueue_script('wya-menu');

        $id = 'wya-menu-' . wp_rand(1000, 999999);
        $l = $settings['layout'];
        $m = $settings['mount'];

        ob_start();
        ?>
        <nav
            id="<?php echo esc_attr($id); ?>"
            class="wya-menu <?php echo esc_attr($atts['class']); ?>"
            aria-label="<?php echo esc_attr($settings['aria_label']); ?>"
            data-target-selector="<?php echo esc_attr($m['target_selector']); ?>"
            data-replace-target="<?php echo !empty($m['replace_target']) ? '1' : '0'; ?>"
            data-pivot-x="<?php echo esc_attr((float) $settings['media']['pivot_x']); ?>"
            data-pivot-y="<?php echo esc_attr((float) $settings['media']['pivot_y']); ?>"
            data-media-type="<?php echo esc_attr($settings['media']['type']); ?>"
            data-head-desktop="<?php echo esc_attr((float) $settings['scene']['head_desktop']); ?>"
            data-head-mobile="<?php echo esc_attr((float) $settings['scene']['head_mobile']); ?>"
            data-stage-desktop="<?php echo esc_attr((float) $settings['scene']['stage_desktop']); ?>"
            data-stage-mobile="<?php echo esc_attr((float) $settings['scene']['stage_mobile']); ?>"
            data-layout-mode="<?php echo esc_attr($l['mode']); ?>"
            data-radius-desktop="<?php echo esc_attr((float) $l['radius_desktop']); ?>"
            data-radius-mobile="<?php echo esc_attr((float) $l['radius_mobile']); ?>"
            data-ellipse-x="<?php echo esc_attr((float) $l['ellipse_x']); ?>"
            data-ellipse-y="<?php echo esc_attr((float) $l['ellipse_y']); ?>"
            data-start-angle="<?php echo esc_attr((float) $l['start_angle']); ?>"
            data-arc-range="<?php echo esc_attr((float) $l['arc_range']); ?>"
            data-ring-gap="<?php echo esc_attr((float) $l['ring_gap']); ?>"
            data-item-size="<?php echo esc_attr((float) $l['item_size']); ?>"
            data-label-size="<?php echo esc_attr((float) $l['label_size']); ?>"
            data-label-width="<?php echo esc_attr((float) $l['label_width']); ?>"
            data-max-yaw="<?php echo esc_attr((float) $settings['lookat']['max_yaw']); ?>"
            data-max-pitch="<?php echo esc_attr((float) $settings['lookat']['max_pitch']); ?>"
            data-lookat-smoothing="<?php echo esc_attr((float) $settings['lookat']['smoothing']); ?>"
            data-preview-enabled="<?php echo !empty($settings['preview']['enabled']) ? '1' : '0'; ?>"
            data-preview-width="<?php echo esc_attr((float) $settings['preview']['width']); ?>"
        >
            <div class="wya-menu__stage">
                <div class="wya-menu__media-wrap">
                    <?php if ($settings['media']['type'] === 'mp4'): ?>
                        <video class="wya-menu__media" autoplay muted loop playsinline preload="metadata" src="<?php echo esc_url($settings['media']['url']); ?>" aria-hidden="true"></video>
                    <?php else: ?>
                        <img class="wya-menu__media" src="<?php echo esc_url($settings['media']['url']); ?>" alt="" draggable="false" aria-hidden="true">
                    <?php endif; ?>
                </div>

                <div class="wya-menu__items" role="list">
                    <?php foreach ($items as $index => $item):
                        $item_id = $id . '-item-' . $index;
                        $target = !empty($item['new_tab']) ? '_blank' : '_self';
                        $rel = !empty($item['new_tab']) ? 'noopener noreferrer' : '';
                    ?>
                        <a
                            id="<?php echo esc_attr($item_id); ?>"
                            class="wya-menu__item"
                            role="listitem"
                            href="<?php echo esc_url($item['url']); ?>"
                            target="<?php echo esc_attr($target); ?>"
                            <?php if ($rel): ?>rel="<?php echo esc_attr($rel); ?>"<?php endif; ?>
                            data-ring="<?php echo esc_attr((int) ($item['ring'] ?? 0)); ?>"
                            data-order="<?php echo esc_attr((int) ($item['order'] ?? $index)); ?>"
                            data-preview="<?php echo esc_url($item['preview'] ?? ''); ?>"
                            <?php if (!empty($item['children'])): ?>data-branch="<?php echo esc_attr($item_id . '-branch'); ?>" aria-haspopup="true"<?php endif; ?>
                        >
                            <span class="wya-menu__item-glow" aria-hidden="true"></span>
                            <span class="wya-menu__item-body">
                                <?php if (!empty($item['icon'])): ?>
                                    <img class="wya-menu__item-icon" src="<?php echo esc_url($item['icon']); ?>" alt="" aria-hidden="true" draggable="false">
                                <?php endif; ?>
                                <span class="wya-menu__item-title"><?php echo esc_html($item['title']); ?></span>
                                <?php if (!empty($item['description'])): ?>
                                    <span class="wya-menu__item-description"><?php echo esc_html($item['description']); ?></span>
                                <?php endif; ?>
                            </span>
                        </a>
                    <?php endforeach; ?>
                </div>

                <?php /* 0.6.0: ветки пункта — дерево страниц, раскрывается при наведении */
                foreach ($items as $index => $item):
                    if (empty($item['children']) || !is_array($item['children'])) continue;
                    $item_id = $id . '-item-' . $index; ?>
                    <div class="wya-menu__branch" id="<?php echo esc_attr($item_id . '-branch'); ?>" data-for="<?php echo esc_attr($item_id); ?>" hidden>
                        <?php echo self::render_tree($item['children']); ?>
                    </div>
                <?php endforeach; ?>

                <div class="wya-menu__preview" hidden>
                    <div class="wya-menu__preview-media"></div>
                    <div class="wya-menu__preview-title"></div>
                </div>
            </div>
            <span class="wya-menu__sr-status" aria-live="polite"></span>
        </nav>
        <?php
        return (string) ob_get_clean();
    }
}
WalkingYog_Animated_Menu::instance();
