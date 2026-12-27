// Wrangler runs this entry point before bundling. A stale checkout lacking the
// production guard or any of these suites must fail before a Worker can be uploaded.
import './jd-coverage.test.mjs';
import './jd-lot-lookup.test.mjs';
import './jd-resume.test.mjs';
import './nightly-update.test.mjs';
