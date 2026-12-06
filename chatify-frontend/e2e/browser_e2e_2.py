"""Second browser suite: flows that suite 1 does not click through."""
import json, os, re, sys, time, urllib.request, urllib.error
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.firefox.options import Options
from selenium.webdriver.firefox.service import Service
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from pymongo import MongoClient

BASE = os.environ.get('BASE_URL', 'http://127.0.0.1:4173')
API = 'http://127.0.0.1:5000/api'
LOG = '/tmp/server.log'
FF = '/tmp/mamba/envs/ff/bin'
stamp = str(int(time.time()))[-6:]
passed = failed = 0

def check(name, cond):
    global passed, failed
    if cond: passed += 1; print('  ok  ', name)
    else: failed += 1; print('  FAIL', name)

def api(method, path, token=None, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None)
    req.add_header('Content-Type', 'application/json')
    if token: req.add_header('Authorization', f'Bearer {token}')
    try:
        with urllib.request.urlopen(req) as r: return r.status, json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b'{}')

def otp_for(email):
    for _ in range(25):
        lines = [l for l in open(LOG).read().split('\n') if f'to={email}' in l]
        if lines: return re.search(r'OTP=(\d{6})', lines[-1]).group(1)
        time.sleep(.3)

def make_user(n, i):
    u = dict(name=f'{n.title()} Tester', email=f'{n}{stamp}@e2e.com', username=f'{n}_{stamp}', phone=f'+9188{stamp}{i:02d}', password='Passw0rd!x')
    assert api('POST', '/auth/register', body=u)[0] == 201
    s, r = api('POST', '/auth/verify-otp', body={'email': u['email'], 'otp': otp_for(u['email'])})
    u.update(id=r['data']['user']['id'], token=r['data']['accessToken'])
    return u

def driver():
    o = Options(); o.add_argument('-headless'); o.binary_location = f'{FF}/firefox'
    d = webdriver.Firefox(options=o, service=Service(f'{FF}/geckodriver')); d.set_window_size(1280, 850); return d

def wait(d, t=10): return WebDriverWait(d, t)
def css(d, sel, t=10): return wait(d, t).until(EC.visibility_of_element_located((By.CSS_SELECTOR, sel)))
def xp(d, x, t=10): return wait(d, t).until(EC.visibility_of_element_located((By.XPATH, x)))
def click(d, x, t=10): wait(d, t).until(EC.element_to_be_clickable((By.XPATH, x))).click()
def has_text(d, text, t=8):
    try: wait(d, t).until(EC.presence_of_element_located((By.XPATH, f"//*[text()[contains(., {repr(text)})]]"))); return True
    except Exception: return False
def gone(d, text, t=8):
    try: wait(d, t).until(lambda x: not x.find_elements(By.XPATH, f"//*[text()[contains(., {repr(text)})]]")); return True
    except Exception: return False
def field(d, label): return xp(d, f"//label[normalize-space()='{label}']/following::input[1]")
def fill(d, label, v): e = field(d, label); e.clear(); e.send_keys(v)
def type_otp(d, code): css(d, 'input[aria-label="Digit 1"]').click(); ActionChains(d).send_keys(code).perform()
def n_msgs(d): return len(d.find_elements(By.CSS_SELECTOR, '[data-testid="message"]'))
def ls(d, k): return d.execute_script(f"return localStorage.getItem('{k}')")
def menu(d, item):
    d.find_element(By.CSS_SELECTOR, 'button[aria-label="Chat options"]').click()
    click(d, f"//button[@role='menuitem' and normalize-space()='{item}']")
def ui_login(d, ident, pw):
    d.get(f'{BASE}/login'); fill(d, 'Email, username or phone', ident); fill(d, 'Password', pw)
    click(d, "//button[normalize-space()='Log in']")
def tab(d, name): click(d, f"//nav//button[normalize-space()='{name}']")
def shot(d, n): d.save_screenshot(f'/tmp/e2e/shots/{n}.png')

d = None
try:
    users = {n: make_user(n, i) for i, n in enumerate(['erin', 'bart', 'cleo', 'dana', 'finn'])}
    erin, bart, cleo, dana, finn = (users[k] for k in ['erin', 'bart', 'cleo', 'dana', 'finn'])
    d = driver()

    print('\n# Forgot password (UI)')
    d.get(f'{BASE}/login'); click(d, "//a[normalize-space()='Forgot password?']")
    fill(d, 'Email', erin['email']); click(d, "//button[normalize-space()='Send code']")
    check('reset step shown', has_text(d, 'Set a new password'))
    type_otp(d, otp_for(erin['email']))
    new_pw = 'Brandnew1pass'
    fill(d, 'New password', 'short'); fill(d, 'Confirm new password', 'short')
    click(d, "//button[normalize-space()='Reset password']")
    check('weak password rejected client-side', has_text(d, 'at least 8'))
    fill(d, 'New password', new_pw); fill(d, 'Confirm new password', new_pw)
    click(d, "//button[normalize-space()='Reset password']")
    check('redirected to login after reset', has_text(d, 'Welcome back', 10))
    ui_login(d, erin['email'], 'Passw0rd!x')
    check('old password no longer works', has_text(d, 'Invalid credentials'))
    fill(d, 'Password', new_pw); click(d, "//button[normalize-space()='Log in']")
    check('login with the reset password', has_text(d, 'Start a chat', 12) or has_text(d, 'No conversations yet', 12))
    erin['password'] = new_pw

    print('\n# Message request: Decline and Block (UI)')
    erin_tok = lambda: ls(d, 'chat.accessToken')
    api('POST', f"/chats/direct/{erin['id']}/messages", cleo['token'], {'text': 'hello from cleo'})
    api('POST', f"/chats/direct/{erin['id']}/messages", dana['token'], {'text': 'hello from dana'})
    tab(d, 'Requests')
    check('two requests listed', has_text(d, 'Cleo Tester') and has_text(d, 'Dana Tester'))
    click(d, "//a[.//span[text()='Cleo Tester']]"); click(d, "//button[normalize-space()='Decline']")
    check('declined: back to list, request gone', gone(d, 'Cleo Tester', 8))
    s, r = api('POST', f"/chats/direct/{erin['id']}/messages", cleo['token'], {'text': 'please?'})
    check('declined sender stays blocked (403)', s == 403)
    click(d, "//a[.//span[text()='Dana Tester']]"); click(d, "//button[normalize-space()='Block']")
    check('block from banner removes request', gone(d, 'Dana Tester', 8))
    s, r = api('POST', f"/chats/direct/{erin['id']}/messages", dana['token'], {'text': 'hey'})
    check('blocked sender gets 403', s == 403)

    print('\n# Pagination (load older), delete for me, clear, delete chat')
    api('POST', f"/chats/direct/{erin['id']}/messages", bart['token'], {'text': 'msg 0'})
    s, r = api('GET', '/chats?section=requests', erin_tok()); cid = r['data']['chats'][0]['id']
    api('POST', f"/chats/{cid}/accept", erin_tok())
    for i in range(1, 41): api('POST', f"/chats/{cid}/messages", bart['token'], {'text': f'msg {i}'})
    tab(d, 'All'); click(d, "//a[.//span[text()='Bart Tester']]")
    check('latest page loads (30 of 41)', wait(d, 10).until(lambda x: n_msgs(x) == 30))
    check('newest message visible, oldest not yet', has_text(d, 'msg 40') and not has_text(d, 'msg 0', 1))
    d.execute_script("document.querySelector('[data-testid=message-list]').scrollTop = 0")
    check('scrolling to top loads older messages (all 41)', wait(d, 10).until(lambda x: n_msgs(x) == 41))
    check('oldest message now present', has_text(d, 'msg 0'))
    # delete for me
    d.execute_script("var l=document.querySelector('[data-testid=message-list]'); l.scrollTop = l.scrollHeight"); time.sleep(.5)
    last = d.find_elements(By.CSS_SELECTOR, '[data-testid="message"]')[-1]
    ActionChains(d).move_to_element(last).perform()
    last.find_element(By.CSS_SELECTOR, 'button[aria-label="Message options"]').click()
    click(d, "//button[@role='menuitem' and normalize-space()='Delete for me']")
    click(d, "//div[@role='dialog']//button[normalize-space()='Delete']")
    check('delete for me removes the bubble', wait(d, 8).until(lambda x: n_msgs(x) == 40))
    s, r = api('GET', f"/chats/{cid}/messages?limit=100", bart['token'])
    check('...but the sender still has it', any(m['text'] == 'msg 40' for m in r['data']['messages']))
    menu(d, 'Clear chat'); click(d, "//div[@role='dialog']//button[normalize-space()='Clear']")
    check('clear chat empties the thread', wait(d, 8).until(lambda x: n_msgs(x) == 0))
    menu(d, 'Delete chat'); click(d, "//div[@role='dialog']//button[normalize-space()='Delete']")
    check('delete chat returns to list without it', gone(d, 'Bart Tester', 8) and '/chat/' not in d.current_url)
    api('POST', f"/chats/{cid}/messages", bart['token'], {'text': 'back again'})
    check('new message revives the deleted chat', has_text(d, 'Bart Tester', 8))
    check('revived chat has no old history', (click(d, "//a[.//span[text()='Bart Tester']]"), wait(d, 8).until(lambda x: n_msgs(x) == 1))[1])

    print('\n# Group admin actions (UI)')
    d.find_element(By.CSS_SELECTOR, 'button[aria-label="Back to chats"]') if False else None
    d.get(f'{BASE}/'); css(d, 'button[aria-label="New group"]').click()
    field(d, 'Group name').send_keys('Admin Test')
    for u in (bart, cleo):
        s_in = css(d, 'input[aria-label="Search users"]'); s_in.clear(); s_in.send_keys(u['username'][:8])
        click(d, f"//div[@role='dialog']//button[.//p[text()='{u['name']}']]")
    click(d, "//button[normalize-space()='Create group']")
    check('group created with 3 members', has_text(d, '3 members', 8))
    css(d, 'header button.min-w-0').click()
    check('group info panel opens', has_text(d, 'Group info'))
    click(d, "//button[@aria-label='Rename group']"); nm = css(d, 'input[aria-label="Group name"]'); nm.clear(); nm.send_keys('Renamed Crew')
    click(d, "//button[@aria-label='Save name']")
    check('group renamed', has_text(d, 'Group renamed') or has_text(d, 'Renamed Crew'))
    click(d, "//button[normalize-space()='Add']")
    si = css(d, 'aside input[aria-label="Search users"]'); si.send_keys(finn['username'][:8])
    click(d, f"//aside//button[.//p[text()='{finn['name']}']]")
    check('member added (4 members)', has_text(d, '4 members', 8))
    click(d, f"//button[@aria-label='Remove {finn['name']}']"); click(d, "//div[@role='dialog'][.//h2[text()='Remove member']]//button[normalize-space()='Remove']")
    check('member removed (3 members)', has_text(d, '3 members', 8))
    s, r = api('GET', f"/chats/{r['data']['messages'][0]['chatId']}", bart['token']) if False else (0, {})
    click(d, "//aside//button[normalize-space()='Leave group']")
    click(d, "//div[@role='dialog'][.//h2[text()='Leave group']]//button[normalize-space()='Leave']")
    check('leaving returns to list', gone(d, 'Renamed Crew', 8))
    s, r = api('GET', '/chats?section=groups', bart['token'])
    g = r['data']['chats'][0]
    check('another member was promoted to admin', any(m['role'] == 'admin' for m in g['members']) and g['name'] == 'Renamed Crew')

    print('\n# Settings: email, phone, password, logout-all')
    d.get(f'{BASE}/settings'); click(d, "//nav[@aria-label='Settings sections']//button[normalize-space()='Account']")
    new_email = f'erin.new{stamp}@e2e.com'
    click(d, "//button[@aria-label='Change Email']"); css(d, "div[role='dialog'] input").send_keys(new_email)
    click(d, "//button[normalize-space()='Send code']"); check('email OTP step names the NEW address', has_text(d, new_email))
    type_otp(d, otp_for(new_email)); click(d, "//button[normalize-space()='Confirm change']")
    check('email updated', wait(d, 8).until(lambda x: new_email in x.find_element(By.CSS_SELECTOR, '[data-testid="account-email"]').text))
    time.sleep(1.2)
    click(d, "//button[@aria-label='Change Phone number']"); css(d, "div[role='dialog'] input").send_keys('+919876500011')
    click(d, "//button[normalize-space()='Send code']"); type_otp(d, otp_for(new_email)); click(d, "//button[normalize-space()='Confirm change']")
    check('phone updated', wait(d, 8).until(lambda x: '+919876500011' in x.find_element(By.CSS_SELECTOR, '[data-testid="account-phone"]').text))
    click(d, "//button[@aria-label='Change Username']"); css(d, "div[role='dialog'] input").send_keys(bart['username'])
    click(d, "//button[normalize-space()='Send code']")
    check('taken username shows an error', has_text(d, 'already in use'))
    click(d, "//div[@role='dialog']//button[normalize-space()='Cancel']")
    click(d, "//nav[@aria-label='Settings sections']//button[normalize-space()='Security']")
    fill(d, 'Current password', 'wrong-pass1'); fill(d, 'New password', 'Another1pass'); fill(d, 'Confirm new password', 'Another1pass')
    click(d, "//button[normalize-space()='Update password']"); check('wrong current password rejected', has_text(d, 'incorrect'))
    fill(d, 'Current password', new_pw); click(d, "//button[normalize-space()='Update password']")
    check('password changed and session kept', has_text(d, 'Password changed') and '/settings' in d.current_url)
    check('Admin tab hidden for normal users', not d.find_elements(By.XPATH, "//nav[@aria-label='Settings sections']//button[normalize-space()='Admin']"))
    click(d, "//nav[@aria-label='Settings sections']//button[normalize-space()='Blocked users']")
    check('blocked users tab lists Dana', has_text(d, 'Dana Tester'))
    click(d, "//button[normalize-space()='Unblock']"); check('unblock from settings works', has_text(d, 'No blocked users'))
    s, _ = api('POST', '/auth/refresh', body={'refreshToken': ls(d, 'chat.refreshToken')})
    other = driver(); ui_login(other, erin['username'], 'Another1pass')
    check('second device logged in with the new password', has_text(other, 'Bart Tester', 12) or 'login' not in other.current_url)
    click(d, "//nav[@aria-label='Settings sections']//button[normalize-space()='Security']")
    click(d, "//button[normalize-space()='Log out from all devices']"); click(d, "//div[@role='dialog']//button[normalize-space()='Log out all']")
    check('logout-all returns to login', has_text(d, 'Welcome back', 10))
    # Access tokens are stateless (15 min): the other device is cut off as soon as its access token has to be refreshed.
    other.execute_script("localStorage.setItem('chat.accessToken','expired.garbage.token')"); other.refresh()
    check('other device is signed out once its access token expires', has_text(other, 'Welcome back', 12) or 'login' in other.current_url)
    other.quit()

    print('\n# Expired access token in a live tab + admin tab')
    ui_login(d, erin['username'], 'Another1pass'); check('re-login works', has_text(d, 'Bart Tester', 12))
    d.execute_script("localStorage.setItem('chat.accessToken','expired.garbage.token')")
    d.refresh()
    check('garbage access token is silently refreshed on reload', has_text(d, 'Bart Tester', 12) and 'login' not in d.current_url)
    check('token was replaced by a valid one', ls(d, 'chat.accessToken') != 'expired.garbage.token')
    click(d, "//a[.//span[text()='Bart Tester']]"); box = css(d, 'textarea[aria-label="Message"]'); box.send_keys('still works'); box.send_keys(Keys.ENTER)
    check('sending still works after the refresh', wait(d, 8).until(lambda x: x.execute_script("return [...document.querySelectorAll('[data-testid=message]')].some(m => m.innerText.includes('still works'))")))
    MongoClient('mongodb://127.0.0.1:27017')['chat_system'].users.update_one({'username': erin['username']}, {'$set': {'role': 'admin'}})
    d.get(f'{BASE}/settings'); click(d, "//nav[@aria-label='Settings sections']//button[normalize-space()='Admin']")
    check('admin tab lists users', has_text(d, 'Bart Tester', 8) and has_text(d, 'registered accounts'))
    shot(d, '09_admin')
except Exception:
    import traceback; traceback.print_exc(); failed += 1
    if d:
        try: shot(d, 'ERROR_suite2'); print('url:', d.current_url)
        except Exception: pass
finally:
    try: d and d.quit()
    except Exception: pass
print(f'\nBROWSER E2E #2 RESULT: {passed} passed, {failed} failed'); sys.exit(1 if failed else 0)
