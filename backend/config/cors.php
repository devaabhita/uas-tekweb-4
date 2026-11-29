<?php

return [

    // 'storage/*' ikut dibuka agar foto ruangan bisa ditampilkan oleh React (port 5173)
    'paths' => ['api/*', 'storage/*'],

    'allowed_methods' => ['*'],

    'allowed_origins' => [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
    ],

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    // false karena memakai token Bearer, bukan cookie
    'supports_credentials' => false,

];