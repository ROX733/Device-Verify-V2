
<?php
error_reporting(0);
ini_set('display_errors', '0');
ini_set('log_errors', '1');

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('X-Content-Type-Options: nosniff');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'status' => 'error',
        'message' => 'POST method required'
    ]);
    exit;
}

$DATA_DIR = __DIR__ . '/data';
$BOTS_FILE = $DATA_DIR . '/bots.json';
$USERS_FILE = $DATA_DIR . '/users.json';
$LOG_FILE = $DATA_DIR . '/webhook.log';

if (!is_dir($DATA_DIR)) {
    @mkdir($DATA_DIR, 0750, true);
}

if (!file_exists($USERS_FILE)) {
    @file_put_contents($USERS_FILE, '{}', LOCK_EX);
}

/* =========================================
   BASIC FUNCTIONS
========================================= */

function output($data, $code = 200) {
    http_response_code($code);
    echo json_encode(
        $data,
        JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE
    );
    exit;
}

function writeLog($message) {
    global $LOG_FILE;

    @file_put_contents(
        $LOG_FILE,
        '[' . date('Y-m-d H:i:s') . '] ' . $message . PHP_EOL,
        FILE_APPEND | LOCK_EX
    );
}

function requestUrl($url, $postData = null, $timeout = 8) {

    if (!function_exists('curl_init')) {
        return [
            'ok' => false,
            'code' => 0,
            'body' => null,
            'error' => 'cURL unavailable'
        ];
    }

    $ch = curl_init($url);

    $options = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_PROTOCOLS => CURLPROTO_HTTPS | CURLPROTO_HTTP
    ];

    if ($postData !== null) {
        $options[CURLOPT_POST] = true;
        $options[CURLOPT_HTTPHEADER] = [
            'Content-Type: application/json'
        ];
        $options[CURLOPT_POSTFIELDS] = json_encode($postData);
    }

    curl_setopt_array($ch, $options);

    $body = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $error = curl_error($ch);

    curl_close($ch);

    return [
        'ok' => ($body !== false && $code >= 200 && $code < 300),
        'code' => $code,
        'body' => $body,
        'error' => $error
    ];
}

function readJsonFile($file) {

    if (!file_exists($file)) {
        return [];
    }

    $raw = @file_get_contents($file);

    if ($raw === false || trim($raw) === '') {
        return [];
    }

    $data = json_decode($raw, true);

    return is_array($data) ? $data : [];
}

/* =========================================
   TELEGRAM WEBAPP VALIDATION
========================================= */

function validateTelegram($initData, $token, $expectedUser) {

    if (!$initData || !$token || !$expectedUser) {
        return false;
    }

    $params = [];
    parse_str($initData, $params);

    if (
        empty($params['hash']) ||
        empty($params['auth_date']) ||
        empty($params['user'])
    ) {
        return false;
    }

    $receivedHash = strtolower($params['hash']);

    unset($params['hash']);

    if (!preg_match('/^[a-f0-9]{64}$/', $receivedHash)) {
        return false;
    }

    $authDate = (int)$params['auth_date'];
    $now = time();

    if (
        $authDate <= 0 ||
        $authDate > $now + 60 ||
        $now - $authDate > 600
    ) {
        return false;
    }

    ksort($params);

    $lines = [];

    foreach ($params as $key => $value) {

        if (is_array($value)) {
            return false;
        }

        $lines[] = $key . '=' . $value;
    }

    $dataCheckString = implode("\n", $lines);

    $secretKey = hash_hmac(
        'sha256',
        $token,
        'WebAppData',
        true
    );

    $calculatedHash = hash_hmac(
        'sha256',
        $dataCheckString,
        $secretKey
    );

    if (!hash_equals($calculatedHash, $receivedHash)) {
        return false;
    }

    $user = json_decode($params['user'], true);

    return is_array($user) &&
        isset($user['id']) &&
        (string)$user['id'] === (string)$expectedUser;
}

/* =========================================
   WEBHOOK CALLBACK
========================================= */

function sendCallback($registration, $payload) {

    $webhook = trim($registration['webhook_url'] ?? '');

    if (
        !$webhook ||
        !filter_var($webhook, FILTER_VALIDATE_URL)
    ) {
        writeLog('Invalid webhook URL');
        return false;
    }

    $parts = parse_url($webhook);

    if (
        !$parts ||
        strtolower($parts['scheme'] ?? '') !== 'https' ||
        empty($parts['host'])
    ) {
        writeLog('Webhook must use HTTPS');
        return false;
    }

    $result = requestUrl($webhook, $payload, 8);

    if (!$result['ok']) {

        writeLog(
            'Callback failed HTTP=' . $result['code'] .
            ' Error=' . ($result['error'] ?? '')
        );

        return false;
    }

    return true;
}

function finishVerification($registration, $response, $callbackData) {

    $response['callback_delivered'] = sendCallback(
        $registration,
        $callbackData
    );

    if (!$response['callback_delivered']) {
        writeLog(
            'Callback delivery failed for user ' .
            ($callbackData['user_id'] ?? 'unknown')
        );
    }

    output($response);
}

/* =========================================
   ATOMIC USERS DATABASE
========================================= */

function withUsersLock($file, $callback) {

    $fp = @fopen($file, 'c+');

    if (!$fp) {
        return ['ok' => false];
    }

    if (!flock($fp, LOCK_EX)) {
        fclose($fp);
        return ['ok' => false];
    }

    rewind($fp);

    $raw = stream_get_contents($fp);

    $users = json_decode($raw ?: '{}', true);

    if (!is_array($users)) {
        $users = [];
    }

    $result = $callback($users);

    if (!empty($result['write'])) {

        $json = json_encode(
            $users,
            JSON_PRETTY_PRINT |
            JSON_UNESCAPED_SLASHES |
            JSON_UNESCAPED_UNICODE
        );

        if ($json === false) {
            flock($fp, LOCK_UN);
            fclose($fp);
            return ['ok' => false];
        }

        rewind($fp);

        if (!ftruncate($fp, 0)) {
            flock($fp, LOCK_UN);
            fclose($fp);
            return ['ok' => false];
        }

        $written = fwrite($fp, $json);

        fflush($fp);

        if (
            $written === false ||
            $written !== strlen($json)
        ) {
            flock($fp, LOCK_UN);
            fclose($fp);
            return ['ok' => false];
        }
    }

    flock($fp, LOCK_UN);
    fclose($fp);

    return [
        'ok' => true,
        'result' => $result
    ];
}

/* =========================================
   READ REQUEST
========================================= */

$rawInput = file_get_contents('php://input');
$input = json_decode($rawInput, true);

if (!is_array($input)) {
    output([
        'status' => 'error',
        'message' => 'Invalid JSON request'
    ], 400);
}

$botId = trim((string)(
    $input['botId'] ??
    $input['bot_id'] ??
    $input['id'] ??
    ''
));

$userId = trim((string)(
    $input['userId'] ??
    $input['user_id'] ??
    ''
));

$hash = trim((string)(
    $input['bot_hash'] ??
    $input['hash'] ??
    ''
));

$initData = (string)($input['initData'] ?? '');

if (
    $botId === '' ||
    $userId === '' ||
    $hash === '' ||
    $initData === '' ||
    !ctype_digit($botId) ||
    !ctype_digit($userId)
) {
    output([
        'status' => 'error',
        'message' => 'Missing or invalid verification details'
    ], 400);
}

if (strlen($hash) > 256 || strlen($initData) > 10000) {
    output([
        'status' => 'error',
        'message' => 'Request too large'
    ], 400);
}

/* =========================================
   FIND BOT REGISTRATION
========================================= */

$bots = readJsonFile($BOTS_FILE);
$registration = null;

foreach ($bots as $bot) {

    if (
        is_array($bot) &&
        hash_equals(
            (string)($bot['bot_hash'] ?? ''),
            $hash
        ) &&
        (string)($bot['telegram_bot_id'] ?? '') === $botId &&
        (string)($bot['telegram_user_id'] ?? '') === $userId &&
        strtolower((string)($bot['status'] ?? '')) === 'active'
    ) {
        $registration = $bot;
        break;
    }
}

if (!$registration) {
    output([
        'status' => 'error',
        'message' => 'Invalid or inactive registration'
    ], 403);
}

$token = trim((string)($registration['bot_token'] ?? ''));

if ($token === '' || strpos($token, ':') === false) {
    output([
        'status' => 'error',
        'message' => 'Bot registration token is invalid'
    ], 403);
}

/* =========================================
   VERIFY TELEGRAM BOT IDENTITY
========================================= */

$meResult = requestUrl(
    'https://api.telegram.org/bot' . $token . '/getMe',
    null,
    6
);

if (!$meResult['ok']) {

    writeLog(
        'Telegram getMe failed HTTP=' . $meResult['code']
    );

    output([
        'status' => 'error',
        'message' => 'Unable to validate Telegram bot. Please check bot registration.'
    ], 503);
}

$me = json_decode($meResult['body'], true);

if (
    empty($me['ok']) ||
    (string)($me['result']['id'] ?? '') !== $botId
) {
    output([
        'status' => 'error',
        'message' => 'Bot identity validation failed'
    ], 403);
}

/* =========================================
   VERIFY TELEGRAM WEBAPP SESSION
========================================= */

if (!validateTelegram($initData, $token, $userId)) {

    writeLog(
        'initData validation failed for user ' . $userId
    );

    finishVerification(
        $registration,
        [
            'status' => 'error',
            'title' => 'Verification Failed',
            'message' => 'Telegram session validation failed'
        ],
        [
            'status' => 'error',
            'title' => 'Verification Failed',
            'message' => 'Telegram session validation failed',
            'fp' => '',
            'bot_id' => $botId,
            'user_id' => $userId,
            'hash' => $hash,
            'same_device' => false
        ]
    );
}

/* =========================================
   DEVICE DATA
========================================= */

$visitorId = substr(
    (string)($input['visitorId'] ?? ''),
    0,
    256
);

$canvasHash = substr(
    (string)($input['canvasHash'] ?? ''),
    0,
    256
);

$webglHash = substr(
    (string)($input['webglHash'] ?? ''),
    0,
    256
);

$screenInfo = substr(
    (string)($input['screenInfo'] ?? ''),
    0,
    100
);

$timezone = substr(
    (string)($input['timezone'] ?? ''),
    0,
    100
);

$tzOffset = substr(
    (string)($input['tzOffset'] ?? ''),
    0,
    20
);

$hardware = substr(
    (string)($input['hardware'] ?? ''),
    0,
    100
);

$ua = substr(
    (string)($_SERVER['HTTP_USER_AGENT'] ?? ''),
    0,
    500
);

$ip = (string)($_SERVER['REMOTE_ADDR'] ?? '');

$username = substr(
    (string)($input['username'] ?? ''),
    0,
    100
);

$fp = [
    'visitor_id' => $visitorId,
    'canvas_hash' => $canvasHash,
    'webgl_hash' => $webglHash,
    'screen_info' => $screenInfo,
    'timezone' => $timezone,
    'tz_offset' => $tzOffset,
    'hardware' => $hardware
];

/* =========================================
   OPTIONAL UNOFFICIAL APP CHECK
========================================= */

$uaLower = strtolower($ua);

if (
    strpos($uaLower, 'turbotel') !== false ||
    strpos($uaLower, 'turbo') !== false
) {

    finishVerification(
        $registration,
        [
            'status' => 'error',
            'title' => 'Unsupported App',
            'message' => 'Please open verification in the official Telegram app.'
        ],
        [
            'status' => 'error',
            'title' => 'Unsupported App',
            'message' => 'Please open verification in the official Telegram app.',
            'fp' => $visitorId,
            'bot_id' => $botId,
            'user_id' => $userId,
            'hash' => $hash,
            'same_device' => false
        ]
    );
}

/* =========================================
   NETWORK SIGNAL
========================================= */

$networkCheck = 'unavailable';

if (
    filter_var(
        $ip,
        FILTER_VALIDATE_IP,
        FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE
    )
) {

    $networkResult = requestUrl(
        'http://ip-api.com/json/' .
        rawurlencode($ip) .
        '?fields=status,proxy,hosting',
        null,
        3
    );

    if ($networkResult['ok']) {

        $networkData = json_decode(
            $networkResult['body'],
            true
        );

        if (($networkData['status'] ?? '') === 'success') {

            $networkCheck = 'checked';

            if (
                !empty($networkData['proxy']) ||
                !empty($networkData['hosting'])
            ) {

                finishVerification(
                    $registration,
                    [
                        'status' => 'error',
                        'title' => 'Network Check Failed',
                        'message' => 'Proxy or hosting network detected.'
                    ],
                    [
                        'status' => 'error',
                        'title' => 'Network Check Failed',
                        'message' => 'Proxy or hosting network detected.',
                        'fp' => $visitorId,
                        'bot_id' => $botId,
                        'user_id' => $userId,
                        'hash' => $hash,
                        'same_device' => false
                    ]
                );
            }
        }
    }
}

/* =========================================
   DEVICE FINGERPRINT COMPARISON
========================================= */

$locked = withUsersLock(
    $USERS_FILE,
    function (&$users) use (
        $botId,
        $userId,
        $visitorId,
        $canvasHash,
        $webglHash,
        $screenInfo,
        $timezone,
        $tzOffset,
        $hardware,
        $ip,
        $ua,
        $username,
        $fp,
        $networkCheck
    ) {

        $currentKey = $botId . '_' . $userId;

        /*
         * STEP 1:
         * Check other Telegram accounts first.
         *
         * This must happen BEFORE the current
         * account's Already Verified check.
         */

        $signals = [
            'visitor_id' => $visitorId,
            'canvas_hash' => $canvasHash,
            'webgl_hash' => $webglHash,
            'screen_info' => $screenInfo,
            'hardware' => $hardware
        ];

        $matchedUser = null;
        $matchedCount = 0;
        $matchedReasons = [];

        foreach ($users as $oldKey => $old) {

            if (!is_array($old)) {
                continue;
            }

            if (
                (string)($old['bot_id'] ?? '') !==
                (string)$botId
            ) {
                continue;
            }

            /* Ignore this same Telegram account */
            if (
                (string)($old['user_id'] ?? '') ===
                (string)$userId
            ) {
                continue;
            }

            if (
                strtolower((string)($old['status'] ?? '')) !==
                'verified'
            ) {
                continue;
            }

            $oldFp = $old['fingerprint'] ?? [];

            if (!is_array($oldFp)) {
                continue;
            }

            $matchCount = 0;
            $reasons = [];

            foreach ($signals as $name => $value) {

                if ($value === '') {
                    continue;
                }

                $oldValue = (string)($oldFp[$name] ?? '');

                if (
                    $oldValue !== '' &&
                    hash_equals($oldValue, (string)$value)
                ) {
                    $matchCount++;
                    $reasons[] = $name;
                }
            }

            /*
             * Timezone + offset count as ONE signal,
             * not two separate signals.
             */

            if (
                $timezone !== '' &&
                $tzOffset !== '' &&
                (string)($oldFp['timezone'] ?? '') === $timezone &&
                (string)($oldFp['tz_offset'] ?? '') === $tzOffset
            ) {

                if (!in_array('timezone', $reasons, true)) {
                    $matchCount++;
                    $reasons[] = 'timezone';
                }
            }

            /*
             * At least two distinct matching signals.
             */

            if ($matchCount >= 2) {

                $matchedUser = (string)($old['user_id'] ?? '');
                $matchedCount = $matchCount;
                $matchedReasons = $reasons;

                break;
            }
        }

        $sameDevice = ($matchedUser !== null);

        /*
         * STEP 2:
         * If another account on this bot has the same
         * device fingerprint, allow this account.
         *
         * This takes priority over Already Verified.
         */

        if ($sameDevice) {

            $users[$currentKey] = [
                'bot_id' => $botId,
                'user_id' => $userId,
                'username' => $username,
                'status' => 'verified',
                'type' => 'same_device_allowed',
                'same_device' => true,
                'matched_user' => $matchedUser,
                'match_count' => $matchedCount,
                'match_reasons' => $matchedReasons,
                'fingerprint' => $fp,
                'ip' => $ip,
                'network_check' => $networkCheck,
                'user_agent' => $ua,
                'verified_at' => date('Y-m-d H:i:s'),
                'verified_timestamp' => time()
            ];

            return [
                'write' => true,
                'kind' => 'same_device',
                'same_device' => true,
                'matched_user' => $matchedUser
            ];
        }

        /*
         * STEP 3:
         * No other account matched.
         * Now check whether this exact Telegram account
         * was already verified earlier.
         */

        if (
            isset($users[$currentKey]) &&
            is_array($users[$currentKey]) &&
            strtolower((string)(
                $users[$currentKey]['status'] ?? ''
            )) === 'verified'
        ) {

            return [
                'write' => false,
                'kind' => 'already',
                'same_device' => false
            ];
        }

        /*
         * STEP 4:
         * First verification on a new device/account.
         */

        $users[$currentKey] = [
            'bot_id' => $botId,
            'user_id' => $userId,
            'username' => $username,
            'status' => 'verified',
            'type' => 'verified',
            'same_device' => false,
            'matched_user' => null,
            'match_count' => 0,
            'match_reasons' => [],
            'fingerprint' => $fp,
            'ip' => $ip,
            'network_check' => $networkCheck,
            'user_agent' => $ua,
            'verified_at' => date('Y-m-d H:i:s'),
            'verified_timestamp' => time()
        ];

        return [
            'write' => true,
            'kind' => 'success',
            'same_device' => false
        ];
    }
);

/* =================================
