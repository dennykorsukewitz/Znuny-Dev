# [1.2.0] - 2026-12-14

## Added

- Oracle database support (shared mode, `gvenzl/oracle-free:23-slim` as `znuny-oracle`): Oracle Instant Client 19.23 (`basic`, `sdk`, `sqlplus`) and `DBD::Oracle` in the instance image, automatic schema owner setup and schema import via `config-oracle.sh`, `zd create` / instance lifecycle (`compose.sh`, `network.sh`, `status.sh`), and dashboard service detection.
- Dashboard service cards and the services table show the Docker image of each database and of Selenium.
- Adminer (`zd adminer start|stop|restart|status|remove`): web DB client on `znuny-network` (`http://127.0.0.1:9997/`, `ADMINER_PORT`) for the shared MariaDB / MySQL / PostgreSQL containers, styled like the dashboard (`dev/docker/adminer/adminer.css`). The dashboard Services block lists it with Open / Stop / Restart, and each shared database card has an Adminer button that opens the login with server and user prefilled.

## Changed

- Dashboard link list is `DEV_TOOL_IDS` from the root `.env` only. The committed default is `Fred,ZnunyCodePolicy,module-tools`. `configs/instance/my.env` does not override that key.
- Shared Selenium defaults to `selenium/standalone-chrome-debug:3.141.59-oxygen` (the non-debug Selenium 3 image has no VNC server). For Selenium 3, `zd selenium start` also starts the `znuny-novnc` sidecar (`dev/docker/selenium-novnc`, noVNC on `http://127.0.0.1:7900/` proxying `selenium:5900`); starting Selenium 4 removes it, because Selenium 4 serves noVNC on 7900 itself. `zd selenium start 4` recreates the same hub as `selenium/standalone-chrome:4.49.0`. Instance startup writes `chromeOptions` or `goog:chromeOptions` from the running hub. `is_wd3` is not written, because `Selenium::Remote::Driver` rejects that key in `new()`. The Selenium 3 image is `linux/amd64` only, so that start requests that platform. `znuny-network` is an external network.
- Framework, tool, and package clones now take the full history of the selected branch (`git clone --branch <branch> --single-branch`) instead of a shallow `--depth 1` checkout. `CLONE_DEPTH` is no longer used.
- `zd dbupgrade` and `zd codeupgrade` accept `--version X.Y.Z` and optional `pre`/`post` (same options as module-tools). Code upgrade also accepts the version as a positional argument; `codeupgrade` maps `--version` to module-tools’ positional version. Module-tools arguments are passed with safe shell quoting in the container.
- Thanks to Erwin Liem (@lier0011) for contributing version support for `zd dbupgrade` and `zd codeupgrade`.
- README shows the dark dashboard cards and `zd help`, and links the other screenshots in `docs/images/`.

## Removed

## Fixed

- Parallel instances on `localhost` keep separate agent and customer sessions. Cookie names now use the instance name (`SessionName`, `CustomerPanelSessionName`) instead of the shared value `znuny`. Browsers ignore port, so one cookie name logged you out of the other instance. Restart each instance so `Kernel/Config.pm` is rewritten.

## Security
