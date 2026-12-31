<?php
/**
 * Plugin Name: M1NewsTV AI — Categoria primária e Yoast REST
 * Description: Permite à redação autenticada salvar a categoria primária, frase-chave foco e meta descrição do Yoast SEO via REST.
 * Version: 1.0.0
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * Author: M1NewsTV
 * License: GPL-2.0-or-later
 */
defined('ABSPATH') || exit;

add_action('init', function () {
    $fields = [
        '_yoast_wpseo_primary_category' => ['type' => 'integer', 'sanitize_callback' => 'absint'],
        '_yoast_wpseo_focuskw' => ['type' => 'string', 'sanitize_callback' => 'sanitize_text_field'],
        '_yoast_wpseo_metadesc' => ['type' => 'string', 'sanitize_callback' => 'sanitize_text_field'],
    ];
    foreach ($fields as $key => $schema) {
        register_post_meta('post', $key, array_merge($schema, [
            'single' => true,
            'show_in_rest' => true,
            'auth_callback' => function ($allowed, $meta_key, $post_id) {
                return current_user_can('edit_post', (int) $post_id);
            },
        ]));
    }
}, 99);

add_action('rest_api_init', function () {
    register_rest_route('m1newstv-ai/v1', '/categoria-primaria', [
        'methods' => WP_REST_Server::READABLE,
        'permission_callback' => function () {
            return current_user_can('edit_posts');
        },
        'callback' => function () {
            $meta = get_registered_meta_keys('post', 'post');
            $fields = ['_yoast_wpseo_primary_category', '_yoast_wpseo_focuskw', '_yoast_wpseo_metadesc'];
            $disponivel = defined('WPSEO_VERSION');
            foreach ($fields as $key) {
                $disponivel = $disponivel && !empty($meta[$key]['show_in_rest']);
            }
            return rest_ensure_response(['disponivel' => $disponivel]);
        },
    ]);
});
