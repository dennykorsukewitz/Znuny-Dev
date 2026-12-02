<?php
/**
 * One-click Adminer login for the shared Znuny databases (local dev only).
 *
 * GET /znuny-login.php?server=znuny-mariadb
 *   1. loads the Adminer login form (session cookie + CSRF token),
 *   2. posts the root credentials for that server,
 *   3. forwards the resulting Adminer session cookies and redirect to the browser.
 *
 * Only the shared DB containers below are accepted. The container port is bound to
 * 127.0.0.1 by compose-adminer.yml. Mounted to /var/www/html/znuny-login.php.
 */

$servers = [
    'znuny-mariadb' => [
        'driver' => 'server',
        'user' => 'root',
        'password' => getenv('MARIADB_ROOT_PASSWORD') ?: 'root',
    ],
    'znuny-mysql' => [
        'driver' => 'server',
        'user' => 'root',
        'password' => getenv('MYSQL_ROOT_PASSWORD') ?: 'root',
    ],
    'znuny-postgresql' => [
        'driver' => 'pgsql',
        'user' => 'postgres',
        'password' => getenv('POSTGRES_ROOT_PASSWORD') ?: (getenv('POSTGRES_PASSWORD') ?: 'postgres_shared'),
    ],
];

function fail($code, $message)
{
    http_response_code($code);
    header('Content-Type: text/plain; charset=utf-8');
    echo $message . "\n";
    exit;
}

/** Collect "name=value" cookie pairs (last one wins) and raw Set-Cookie lines from response headers. */
function collect_cookies(array $headers, array &$jar, array &$raw)
{
    foreach ($headers as $line) {
        if (stripos($line, 'Set-Cookie:') !== 0) {
            continue;
        }
        $cookie = trim(substr($line, strlen('Set-Cookie:')));
        $pair = explode(';', $cookie, 2)[0];
        $parts = explode('=', $pair, 2);
        if (count($parts) === 2) {
            $jar[$parts[0]] = $parts[1];
            $raw[$parts[0]] = $cookie;
        }
    }
}

function request($method, $path, array $jar, $body = null)
{
    $headers = ['Host: 127.0.0.1:8080'];
    if ($jar) {
        $pairs = [];
        foreach ($jar as $name => $value) {
            $pairs[] = $name . '=' . $value;
        }
        $headers[] = 'Cookie: ' . implode('; ', $pairs);
    }
    $options = [
        'method' => $method,
        'header' => $headers,
        'follow_location' => 0,
        'ignore_errors' => true,
        'timeout' => 10,
    ];
    if ($body !== null) {
        $options['header'][] = 'Content-Type: application/x-www-form-urlencoded';
        $options['content'] = $body;
    }
    $content = @file_get_contents('http://127.0.0.1:8080' . $path, false, stream_context_create(['http' => $options]));
    return [$content === false ? '' : $content, $http_response_header ?? []];
}

$server = $_GET['server'] ?? '';
if (!is_string($server) || !isset($servers[$server])) {
    fail(400, 'Unknown server. Use one of: ' . implode(', ', array_keys($servers)));
}
$config = $servers[$server];

$jar = [];
$raw = [];

// 1. Login form: session cookie and CSRF token.
[$form, $responseHeaders] = request('GET', '/', $jar);
collect_cookies($responseHeaders, $jar, $raw);
if (!preg_match("~name='token' value='([^']+)'~", $form, $match)) {
    fail(502, 'Adminer login form has no token field.');
}

// 2. Post the credentials.
$post = http_build_query([
    'auth' => [
        'driver' => $config['driver'],
        'server' => $server,
        'username' => $config['user'],
        'password' => $config['password'],
        'db' => '',
    ],
    'token' => $match[1],
]);
[$ignored, $responseHeaders] = request('POST', '/', $jar, $post);
collect_cookies($responseHeaders, $jar, $raw);

$location = '';
foreach ($responseHeaders as $line) {
    if (stripos($line, 'Location:') === 0) {
        $location = trim(substr($line, strlen('Location:')));
    }
}
if ($location === '') {
    fail(401, "Adminer login for {$server} failed (wrong root password for this server, or the database is not running).");
}

// 3. Hand the session to the browser and continue in Adminer.
foreach ($raw as $cookie) {
    header('Set-Cookie: ' . $cookie, false);
}
header('Cache-Control: no-store');
// Adminer answers with a relative "?server=..." URL: anchor it at the root, not at this script.
if ($location[0] === '?') {
    $location = '/' . $location;
}
header('Location: ' . $location);
http_response_code(302);
