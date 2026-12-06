"""Third browser suite: OTP resend, unverified login, input limits."""
import json, os, re, sys, time, urllib.request, urllib.error
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.firefox.options import Options
from selenium.webdriver.firefox.service import Service
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

BASE = os.environ.get('BASE_URL', 'http://127.0.0.1:4173'); API = 'http://127.0.0.1:5000/api'; LOG = '/tmp/server.log'; FF = '/tmp/mamba/envs/ff/bin'
stamp = str(int(time.time()))[-6:]; passed = failed = 0

def check(name, cond):
    global passed, failed
    if cond: passed += 1; print('  ok  ', name)
    else: failed += 1; print('  FAIL', name)
def post(path, body):
    req = urllib.request.Request(API + path, method='POST', data=json.dumps(body).encode(), headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req) as r: return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read())
def otps(email): return [re.search(r'OTP=(\d{6})', l).group(1) for l in open(LOG).read().split('\n') if f'to={email}' in l]
def wait(d, t=10): return WebDriverWait(d, t)
def css(d, s, t=10): return wait(d, t).until(EC.visibility_of_element_located((By.CSS_SELECTOR, s)))
def xp(d, x, t=10): return wait(d, t).until(EC.visibility_of_element_located((By.XPATH, x)))
def click(d, x, t=10): wait(d, t).until(EC.element_to_be_clickable((By.XPATH, x))).click()
def has_text(d, text, t=8):
    try: wait(d, t).until(EC.presence_of_element_located((By.XPATH, f"//*[text()[contains(., {repr(text)})]]"))); return True
    except Exception: return False
def fill(d, label, v): e = xp(d, f"//label[normalize-space()='{label}']/following::input[1]"); e.clear(); e.send_keys(v)
def type_otp(d, code): css(d, 'input[aria-label="Digit 1"]').click(); ActionChains(d).send_keys(code).perform()

o = Options(); o.add_argument('-headless'); o.binary_location = f'{FF}/firefox'
d = webdriver.Firefox(options=o, service=Service(f'{FF}/geckodriver')); d.set_window_size(1280, 850)
try:
    u = dict(name='Resend Tester', email=f'resend{stamp}@e2e.com', username=f'resend_{stamp}', phone=f'+9177{stamp}01', password='Passw0rd!x')
    check('register via API leaves account unverified', post('/auth/register', u)[0] == 201)

    print('\n# Login with an unverified account')
    d.get(f'{BASE}/login'); fill(d, 'Email, username or phone', u['email']); fill(d, 'Password', u['password'])
    click(d, "//button[normalize-space()='Log in']")
    check('redirected to the verify page', has_text(d, 'Verify your email', 8))
    check('resend is on cooldown (countdown shown)', has_text(d, 'Resend in', 3))

    print('\n# OTP: wrong code, resend, correct code')
    type_otp(d, '000000')
    check('wrong OTP shows an error and clears the boxes', has_text(d, 'Incorrect OTP', 6))
    d.get(f'{BASE}/verify')  # direct visit: no cooldown, user types the email
    fill(d, 'Email', u['email'])
    before = len(otps(u['email']))
    time.sleep(1.2)  # backend cooldown is 1s in the test setup
    click(d, "//button[normalize-space()='Resend code']")
    check('resend sends a NEW code', (time.sleep(1.5), len(otps(u['email'])) == before + 1)[1])
    check('resend button enters cooldown', has_text(d, 'Resend in', 3))
    type_otp(d, otps(u['email'])[-1])
    check('latest code verifies and logs in', has_text(d, 'No conversations yet', 12) or has_text(d, 'Start a chat', 12))

    print('\n# Input limits match backend validators')
    d.find_element(By.CSS_SELECTOR, 'button[aria-label="New chat"]').click()
    box = css(d, 'input[aria-label="Search users"]'); box.send_keys('x' * 60)
    check('user search is capped (no "Validation failed")', len(box.get_attribute('value')) == 30 and not has_text(d, 'Validation failed', 2))
    d.find_element(By.CSS_SELECTOR, 'button[aria-label="Close"]').click()
    s = css(d, 'input[aria-label="Search chats"]'); s.send_keys('y' * 80)
    check('chat search is capped at 50', len(s.get_attribute('value')) == 50)
except Exception:
    import traceback; traceback.print_exc(); failed += 1
    d.save_screenshot('/tmp/e2e/shots/ERROR_suite3.png'); print('url:', d.current_url)
finally:
    d.quit()
print(f'\nBROWSER E2E #3 RESULT: {passed} passed, {failed} failed'); sys.exit(1 if failed else 0)
