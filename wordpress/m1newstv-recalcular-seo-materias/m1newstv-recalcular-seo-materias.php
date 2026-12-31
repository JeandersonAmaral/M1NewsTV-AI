<?php
/**
 * Plugin Name: M1NewsTV — Recalcular SEO de Matérias
 * Description: Recalcula notas pendentes no editor real do Yoast e salva apenas as pontuações ausentes. Execução em lote e modo automático opcional na lista de posts.
 * Version: 1.1.0
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * Author: M1NewsTV
 * License: GPL-2.0-or-later
 */
defined('ABSPATH') || exit;

final class M1NewsTV_SEO_Materias {
    const PAGE = 'm1newstv-seo-materias';
    const ACTION = 'm1newstv_seo_materias';
    const STATUSES = ['publish', 'draft', 'pending', 'future', 'private'];
    const SCORES = ['seo' => 'linkdex', 'readability' => 'content_score'];

    public static function init() {
        add_action('admin_menu', [__CLASS__, 'menu']);
        add_action('admin_enqueue_scripts', [__CLASS__, 'assets'], 100);
        add_action('wp_ajax_' . self::ACTION, [__CLASS__, 'ajax']);
        add_action('admin_notices', [__CLASS__, 'auto_notice']);
    }

    private static function allowed() {
        return current_user_can('manage_options') && current_user_can('edit_posts');
    }

    private static function yoast() {
        return defined('WPSEO_VERSION') && is_callable(['WPSEO_Meta', 'get_value'])
            && is_callable(['WPSEO_Meta', 'set_value']);
    }

    private static function score($value) {
        return is_numeric($value) && (float) $value === (float) (int) $value
            && (int) $value > 0 && (int) $value <= 100 ? (int) $value : 0;
    }

    private static function eligible($post) {
        return $post instanceof WP_Post && $post->post_type === 'post'
            && in_array($post->post_status, self::STATUSES, true)
            && empty($post->post_password)
            && current_user_can('edit_post', $post->ID)
            && trim((string) WPSEO_Meta::get_value('focuskw', $post->ID)) !== ''
            && !in_array((string) WPSEO_Meta::get_value('meta-robots-noindex', $post->ID), ['1', 'noindex'], true);
    }

    private static function indexable($id) {
        try {
            if (!function_exists('YoastSEO')) return [false, null];
            $repo = YoastSEO()->classes->get(\Yoast\WP\SEO\Repositories\Indexable_Repository::class);
            return [true, $repo->find_by_id_and_type($id, 'post', false)];
        } catch (Throwable $e) {
            return [false, null];
        }
    }

    private static function matches_index($id, $seo, $readability) {
        list($available, $index) = self::indexable($id);
        if (!$available) return null;
        if (!$index) return false;
        return (!$seo || (int) $index->primary_focus_keyword_score === $seo)
            && (!$readability || (int) $index->readability_score === $readability);
    }

    private static function fingerprint($post) {
        $id = $post->ID;
        $data = [];
        foreach (['focuskw','title','metadesc','is_cornerstone','primary_category','meta-robots-noindex'] as $field) {
            $data[$field] = get_post_meta($id, '_yoast_wpseo_' . $field, true);
        }
        $cats = wp_get_post_categories($id);
        $tags = wp_get_post_tags($id, ['fields' => 'ids']);
        return hash('sha256', serialize([
            $post->post_title, $post->post_content, $post->post_excerpt, $post->post_name,
            $post->post_modified_gmt, $post->post_status, $post->post_author,
            get_post_thumbnail_id($id), $data, $cats, $tags, get_locale(),
        ]));
    }

    private static function row($post) {
        $id = (int) $post->ID;
        $seo = self::score(WPSEO_Meta::get_value('linkdex', $id));
        $read = self::score(WPSEO_Meta::get_value('content_score', $id));
        $matches = self::matches_index($id, $seo, $read);
        $url = add_query_arg([
            'm1n_seo_lote' => '1',
            'm1n_seo_nonce' => wp_create_nonce(self::ACTION . '_editor_' . $id),
        ], get_edit_post_link($id, 'raw'));
        return [
            'id' => $id,
            'title' => $post->post_title ?: '(Sem título)',
            'status' => $post->post_status,
            'keyword' => trim((string) WPSEO_Meta::get_value('focuskw', $id)),
            'seo' => $seo,
            'readability' => $read,
            'index_match' => $matches,
            'fingerprint' => self::fingerprint($post),
            'url' => esc_url_raw($url),
        ];
    }

    private static function query() {
        $page = isset($_GET['m1n_page']) && is_scalar($_GET['m1n_page']) ? max(1, absint($_GET['m1n_page'])) : 1;
        return new WP_Query([
            'post_type' => 'post', 'post_status' => self::STATUSES,
            'posts_per_page' => 30, 'paged' => $page,
            'orderby' => ['date' => 'DESC', 'ID' => 'DESC'],
            'ignore_sticky_posts' => true,
            'meta_query' => [[
                'key' => '_yoast_wpseo_focuskw',
                'value' => '',
                'compare' => '!=',
            ]],
        ]);
    }

    public static function menu() {
        add_management_page('M1NewsTV — SEO de Matérias', 'M1NewsTV — SEO de Matérias', 'manage_options', self::PAGE, [__CLASS__, 'page']);
    }

    public static function assets($hook) {
        if (!self::allowed() || !self::yoast()) return;
        if ($hook === 'tools_page_' . self::PAGE) {
            wp_enqueue_script('m1n-seo-post-reader', plugins_url('leitor.js', __FILE__), [], '1.1.0', true);
            wp_enqueue_script('m1n-seo-post-batch', plugins_url('recalcular.js', __FILE__), ['m1n-seo-post-reader'], '1.1.0', true);
            wp_localize_script('m1n-seo-post-batch', 'M1NewsTVSeoMaterias', [
                'ajax' => admin_url('admin-ajax.php'),
                'nonce' => wp_create_nonce(self::ACTION),
                'action' => self::ACTION,
            ]);
            return;
        }
        $screen = get_current_screen();
        if ($hook === 'edit.php' && $screen && $screen->post_type === 'post') {
            wp_enqueue_script('m1n-seo-post-reader', plugins_url('leitor.js', __FILE__), [], '1.1.0', true);
            wp_enqueue_script('m1n-seo-post-auto', plugins_url('automatico.js', __FILE__), ['m1n-seo-post-reader'], '1.1.0', true);
            wp_localize_script('m1n-seo-post-auto', 'M1NewsTVSeoAuto', [
                'ajax' => admin_url('admin-ajax.php'),
                'nonce' => wp_create_nonce(self::ACTION),
                'action' => self::ACTION,
                'user' => get_current_user_id(),
                'limit' => 5,
            ]);
            return;
        }
        // Proteção adicional apenas no iframe de análise autorizado, nunca no editor comum.
        if ($hook !== 'post.php' || empty($_GET['m1n_seo_lote'])) return;
        $id = isset($_GET['post']) && is_scalar($_GET['post']) ? absint($_GET['post']) : 0;
        $nonce = isset($_GET['m1n_seo_nonce']) && is_string($_GET['m1n_seo_nonce']) ? sanitize_text_field(wp_unslash($_GET['m1n_seo_nonce'])) : '';
        if (!$id || !wp_verify_nonce($nonce, self::ACTION . '_editor_' . $id) || !self::eligible(get_post($id))) return;
        wp_dequeue_script('autosave');
        $screen = get_current_screen();
        wp_enqueue_script('m1n-seo-post-readonly', plugins_url('somente-leitura.js', __FILE__), ['wp-data'], '1.1.0', true);
        wp_localize_script('m1n-seo-post-readonly', 'M1NewsTVSeoEditor', [
            'block' => $screen && $screen->is_block_editor() ? 1 : 0,
        ]);
    }

    public static function auto_notice() {
        $screen = get_current_screen();
        if (!self::allowed() || !self::yoast() || !$screen || $screen->base !== 'edit' || $screen->post_type !== 'post') return;
        echo '<div class="notice notice-info" id="m1n-seo-auto" style="display:none"><p><strong>M1NewsTV — Yoast SEO</strong> <span id="m1n-seo-auto-status" role="status">Análise automática desligada.</span> ';
        echo '<button type="button" class="button button-small" id="m1n-seo-auto-toggle">Ativar análise automática</button> ';
        echo '<button type="button" class="button button-small" id="m1n-seo-auto-run" hidden>Verificar pendências</button> ';
        echo '<button type="button" class="button button-small" id="m1n-seo-auto-refresh" hidden>Atualizar lista</button></p>';
        echo '<p id="m1n-seo-auto-details" hidden></p>';
        echo '<iframe id="m1n-seo-auto-frame" title="Editor WordPress em análise SEO" tabindex="-1" aria-hidden="true" src="about:blank" style="position:fixed;left:-15000px;top:0;width:1280px;height:900px;border:0;pointer-events:none"></iframe></div>';
    }

    private static function any_edit_lock($id) {
        // O check nativo ignora o próprio usuário; o modo automático também respeita
        // uma sessão de edição aberta pelo mesmo usuário em outra aba.
        $lock = get_post_meta($id, '_edit_lock', true);
        if (!$lock || !is_string($lock)) return false;
        $parts = explode(':', $lock);
        $window = max(30, (int) apply_filters('wp_check_post_lock_window', 150));
        return !empty($parts[1]) && (int) $parts[0] > time() - $window;
    }

    private static function queue() {
        $raw = isset($_POST['ids']) && is_string($_POST['ids']) ? wp_unslash($_POST['ids']) : '';
        if (strlen($raw) > 2000 || !preg_match('/^\d+(,\d+)*$/D', $raw)) wp_send_json_error('Lista de posts inválida.', 400);
        $ids = array_slice(array_values(array_unique(array_filter(array_map('absint', explode(',', $raw))))), 0, 100);
        $rows = []; $pending = 0; $locked = 0;
        foreach ($ids as $id) {
            $post = get_post($id);
            if (!self::eligible($post)) continue;
            $seo = self::score(WPSEO_Meta::get_value('linkdex', $id));
            $read = self::score(WPSEO_Meta::get_value('content_score', $id));
            if ($seo && $read && self::matches_index($id, $seo, $read) !== false) continue;
            $pending++;
            if (self::any_edit_lock($id)) { $locked++; continue; }
            if (count($rows) < 5) $rows[] = ['id' => $id, 'title' => $post->post_title ?: '(Sem título)'];
        }
        wp_send_json_success(['rows' => $rows, 'pending' => $pending, 'locked' => $locked]);
    }

    private static function rebuild($id, $seo, $readability) {
        try {
            if (!function_exists('YoastSEO')) return false;
            $repo = YoastSEO()->classes->get(\Yoast\WP\SEO\Repositories\Indexable_Repository::class);
            $builder = YoastSEO()->classes->get(\Yoast\WP\SEO\Builders\Indexable_Builder::class);
            $index = $repo->find_by_id_and_type($id, 'post', false);
            if ($index) {
                $builder->build_for_id_and_type($id, 'post', $index);
            } else {
                $builder->build_for_id_and_type($id, 'post');
            }
            return self::matches_index($id, $seo, $readability) === true;
        } catch (Throwable $e) {
            return false;
        }
    }

    public static function ajax() {
        if (!self::allowed() || !self::yoast()) wp_send_json_error('Acesso restrito ou Yoast inativo.', 403);
        check_ajax_referer(self::ACTION, 'nonce');
        $mode = isset($_POST['mode']) && is_string($_POST['mode']) ? sanitize_key($_POST['mode']) : '';
        if ($mode === 'queue') self::queue();

        $id = isset($_POST['id']) && is_scalar($_POST['id']) ? absint($_POST['id']) : 0;
        $post = $id > 0 ? get_post($id) : null;
        if (!self::eligible($post)) wp_send_json_error('Matéria não elegível, sem frase-chave ou sem permissão.', 404);
        if (!function_exists('wp_check_post_lock')) require_once ABSPATH . 'wp-admin/includes/post.php';
        if (wp_check_post_lock($id)) wp_send_json_error('Matéria em edição por outro usuário. Tente depois.', 409);
        if ($mode === 'auto_check' && self::any_edit_lock($id)) wp_send_json_error('Matéria aberta para edição. Será ignorada nesta rodada.', 409);
        $before = self::row($post);
        if ($mode === 'check' || $mode === 'auto_check') wp_send_json_success($before);
        if ($mode !== 'save') wp_send_json_error('Operação inválida.', 400);
        $fingerprint = isset($_POST['fingerprint']) && is_string($_POST['fingerprint']) ? sanitize_text_field(wp_unslash($_POST['fingerprint'])) : '';
        if (!hash_equals($before['fingerprint'], $fingerprint)) wp_send_json_error('A matéria ou seus campos SEO mudaram durante a análise. Nenhuma nota salva.', 409);
        // Nunca substitui uma nota já calculada, nem aceita campos arbitrários.
        // Apenas os dois campos previstos; os valores devem vir da análise do editor.
        $saved = [];
        foreach (self::SCORES as $field => $key) {
            if ($before[$field] > 0) continue;
            $value = isset($_POST[$field]) && is_scalar($_POST[$field]) ? self::score($_POST[$field]) : 0;
            if (!$value) continue;
            $meta_key = '_yoast_wpseo_' . $key;
            $old = get_post_meta($id, $meta_key, true);
            if (self::score($old)) continue;
            if (!metadata_exists('post', $id, $meta_key)) {
                add_post_meta($id, $meta_key, (string) $value, true);
            } else {
                update_post_meta($id, $meta_key, (string) $value, $old);
            }
            if (self::score(WPSEO_Meta::get_value($key, $id)) === $value) $saved[] = $field;
        }
        $after = self::row(get_post($id));
        if (!$after['seo'] && !$after['readability']) wp_send_json_error('Nenhuma pontuação real foi disponibilizada pelo Yoast.', 422);
        // Atualiza somente o indexable desse post, sem chamar wp_update_post().
        $indexed = self::rebuild($id, $after['seo'], $after['readability']);
        $after = self::row(get_post($id));
        $after['indexed'] = $indexed;
        $after['saved'] = $saved;
        wp_send_json_success($after);
    }

    public static function page() {
        if (!self::allowed()) wp_die('Acesso restrito.');
        echo '<div class="wrap"><h1>M1NewsTV — Recalcular SEO de Matérias</h1>';
        if (!self::yoast()) {
            echo '<div class="notice notice-error inline"><p>Ative o Yoast SEO antes de utilizar a ferramenta.</p></div></div>';
            return;
        }
        echo '<p>Selecione matérias com análise pendente. A ferramenta abre o editor real em uma área de análise, coleta as notas do Yoast e grava apenas as que estão faltando. Não atualiza o conteúdo, a data de publicação ou o status da matéria.</p>';
        echo '<p><strong>Comece com apenas uma matéria.</strong> Faça backup do banco, não edite os mesmos posts em outra aba e mantenha esta página aberta durante a execução.</p>';
        $query = self::query();
        $rows = [];
        foreach ($query->posts as $post) {
            if (!self::eligible($post)) continue;
            $row = self::row($post);
            if (!$row['seo'] || !$row['readability'] || $row['index_match'] === false) $rows[] = $row;
        }
        $current = isset($_GET['m1n_page']) && is_scalar($_GET['m1n_page']) ? max(1, absint($_GET['m1n_page'])) : 1;
        echo '<p>Página ' . esc_html($current) . ' de ' . esc_html(max(1, (int) $query->max_num_pages)) . ' — ' . esc_html(count($rows)) . ' pendente(s) nesta página. Matérias sem frase-chave, protegidas por senha ou com noindex explícito não são incluídas.</p>';
        if ($current > 1) echo '<a class="button" href="' . esc_url(add_query_arg(['page'=>self::PAGE,'m1n_page'=>$current-1], admin_url('tools.php'))) . '">← Anterior</a> ';
        if ($current < $query->max_num_pages) echo '<a class="button" href="' . esc_url(add_query_arg(['page'=>self::PAGE,'m1n_page'=>$current+1], admin_url('tools.php'))) . '">Próxima →</a>';
        echo '<table class="widefat striped" style="margin:16px 0"><thead><tr><td class="check-column"><input type="checkbox" id="m1n-seo-all" aria-label="Selecionar todas"></td><th>Matéria / frase-chave</th><th>SEO</th><th>Legibilidade</th><th>Índice</th></tr></thead><tbody>';
        foreach ($rows as $row) {
            echo '<tr><td class="check-column"><input class="m1n-seo-select" type="checkbox" value="' . esc_attr($row['id']) . '" aria-label="' . esc_attr($row['title']) . '"></td>';
            echo '<td><strong>' . esc_html($row['title']) . '</strong><br><small>#' . esc_html($row['id']) . ' · ' . esc_html($row['keyword']) . '</small></td>';
            echo '<td>' . esc_html($row['seo'] ?: 'Pendente') . '</td><td>' . esc_html($row['readability'] ?: 'Pendente') . '</td>';
            echo '<td>' . esc_html($row['index_match'] === true ? 'Sincronizado' : ($row['index_match'] === false ? 'Pendente' : 'Não verificado')) . '</td></tr>';
        }
        if (!$rows) echo '<tr><td colspan="5">Nenhuma matéria elegível pendente nesta página.</td></tr>';
        echo '</tbody></table>';
        echo '<p><label><input type="checkbox" id="m1n-seo-confirm"> Fiz o backup e autorizo a gravação das pontuações faltantes nas matérias selecionadas.</label></p>';
        echo '<p><button type="button" class="button button-primary" id="m1n-seo-start" disabled>Recalcular selecionadas</button> <button type="button" class="button" id="m1n-seo-stop" disabled>Parar após a atual</button></p>';
        echo '<p id="m1n-seo-status" role="status">Selecione as matérias para iniciar.</p><progress id="m1n-seo-progress" max="1" value="0" style="width:100%;max-width:640px"></progress>';
        echo '<ul id="m1n-seo-log" aria-live="polite"></ul>';
        echo '<details id="m1n-seo-preview"><summary>Editor em análise (apenas acompanhamento)</summary><iframe id="m1n-seo-frame" title="Editor WordPress em análise" style="width:100%;height:650px;border:1px solid #c3c4c7;pointer-events:none" tabindex="-1" src="about:blank"></iframe></details>';
        echo '<p>Ao final, confira <a href="' . esc_url(admin_url('edit.php')) . '">Posts → Todos os posts</a>. Recarregue a ferramenta para ver a fila atual.</p></div>';
    }
}
M1NewsTV_SEO_Materias::init();
