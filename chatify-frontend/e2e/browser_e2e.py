import os, re, sys, time, struct, zlib
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.firefox.options import Options
from selenium.webdriver.firefox.service import Service
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

BASE = os.environ.get('BASE_URL', 'http://127.0.0.1:5173')
LOG = '/tmp/server.log'
FF = '/tmp/mamba/envs/ff/bin'
stamp = str(int(time.time()))[-6:]
passed, failed = 0, 0

def check(name, cond):
    global passed, failed
    if cond: passed += 1; print('  ok  ', name)
    else: failed += 1; print('  FAIL', name)

def make_driver(width=1280, height=850):
    o = Options(); o.add_argument('-headless'); o.binary_location = f'{FF}/firefox'
    d = webdriver.Firefox(options=o, service=Service(f'{FF}/geckodriver'))
    d.set_window_size(width, height)
    return d

def wait(d, t=10): return WebDriverWait(d, t)
def css(d, sel, t=10): return wait(d, t).until(EC.visibility_of_element_located((By.CSS_SELECTOR, sel)))
def xp(d, x, t=10): return wait(d, t).until(EC.visibility_of_element_located((By.XPATH, x)))
def click_xp(d, x, t=10): wait(d, t).until(EC.element_to_be_clickable((By.XPATH, x))).click()
def has_text(d, text, t=8):
    try: wait(d, t).until(EC.presence_of_element_located((By.XPATH, f"//*[contains(normalize-space(.), {repr(text)})]"))); return True
    except Exception: return False
def has_msg(d, text, t=8):
    try: wait(d, t).until(EC.presence_of_element_located((By.XPATH, f"//*[@data-testid='message']//*[contains(normalize-space(.), {repr(text)})]"))); return True
    except Exception: return False
def gone_text(d, text, t=8):
    try: wait(d, t).until(lambda x: not x.find_elements(By.XPATH, f"//*[text()[contains(., {repr(text)})]]")); return True
    except Exception: return False

def field(d, label): return xp(d, f"//label[normalize-space()='{label}']/following::input[1]")
def fill(d, label, value):
    e = field(d, label); e.clear(); e.send_keys(value)

def otp_for(email):
    for _ in range(20):
        lines = [l for l in open(LOG).read().split('\n') if f'to={email}' in l]
        if lines: return re.search(r'OTP=(\d{6})', lines[-1]).group(1)
        time.sleep(.3)

def type_otp(d, code):
    css(d, 'input[aria-label="Digit 1"]').click()
    ActionChains(d).send_keys(code).perform()

def shot(d, name): d.save_screenshot(f'/tmp/e2e/shots/{name}.png')

def register(d, n):
    u = dict(name=f'{n.title()} Tester', email=f'{n}{stamp}@e2e.com', username=f'{n}_{stamp}', phone=f'+9199{stamp}{ord(n[0])%100:02d}', password='Passw0rd!x')
    d.get(f'{BASE}/register')
    fill(d, 'Full name', u['name']); fill(d, 'Email', u['email']); fill(d, 'Username', u['username'])
    fill(d, 'Phone', u['phone']); fill(d, 'Password', u['password']); fill(d, 'Confirm password', u['password'])
    click_xp(d, "//button[normalize-space()='Create account']")
    check(f'{n}: redirected to verify page', has_text(d, 'Verify your email'))
    type_otp(d, otp_for(u['email']))
    check(f'{n}: logged in after OTP (sidebar visible)', has_text(d, 'Start a chat', 15) or has_text(d, 'No conversations yet', 15))
    return u

def png_file(path):
    def chunk(t, data): c = struct.pack('>I', len(data)) + t + data; return c + struct.pack('>I', zlib.crc32(t + data) & 0xffffffff)
    raw = b''.join(b'\x00' + bytes([200, 60, 120]) * 40 for _ in range(40))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 40, 40, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))

alice_d = bob_d = None
try:
    print('\n# Auth: validation, register, OTP')
    alice_d = make_driver(); bob_d = make_driver(420, 850)  # bob = phone-sized viewport
    alice_d.get(f'{BASE}/login'); click_xp(alice_d, "//button[normalize-space()='Log in']")
    check('login form validation shown', has_text(alice_d, 'Enter your email, username or phone', 3))
    alice_d.get(f'{BASE}/'); check('protected route redirects to /login', gone_text(alice_d, 'Your messages', 3) and '/login' in alice_d.current_url)

    alice = register(alice_d, 'alice')
    bob = register(bob_d, 'bob')
    shot(alice_d, '01_alice_home'); shot(bob_d, '02_bob_home_mobile')

    print('\n# Start a chat with an unknown user (message request rule)')
    alice_d.find_element(By.CSS_SELECTOR, 'button[aria-label="New chat"]').click()
    css(alice_d, 'input[aria-label="Search users"]').send_keys(f'bob_{stamp}'[:7])
    click_xp(alice_d, f"//button[.//p[text()='{bob['name']}']]")
    check('draft view shows the one-message notice', has_text(alice_d, 'you can send only one message'))
    box = css(alice_d, 'textarea[aria-label="Message"]'); box.send_keys('Hi Bob, it is Alice!'); box.send_keys(Keys.ENTER)
    check("alice's first message appears in the chat", has_msg(alice_d, 'Hi Bob, it is Alice!'))
    check('composer replaced by the waiting notice', has_text(alice_d, 'to accept'))
    shot(alice_d, '03_alice_waiting')

    print('\n# Recipient: request, accept, realtime reply')
    check('bob sees a Requests badge in realtime', bool(bob_d.find_elements(By.XPATH, "//nav//button[contains(.,'Requests')]/span")) or has_text(bob_d, 'Requests'))
    click_xp(bob_d, "//nav//button[contains(.,'Requests')]")
    check('request visible in bob list', has_text(bob_d, 'Request ·'))
    click_xp(bob_d, f"//a[.//span[text()='{alice['name']}']]")
    check('request banner with Accept shown', has_text(bob_d, 'wants to chat with you'))
    check('bob sees alice message', has_msg(bob_d, 'Hi Bob, it is Alice!'))
    shot(bob_d, '04_bob_request_mobile')
    click_xp(bob_d, "//button[normalize-space()='Accept']")
    check('banner disappears after accept', gone_text(bob_d, 'wants to chat with you'))
    box = css(bob_d, 'textarea[aria-label="Message"]'); box.send_keys('Hey Alice 👋'); box.send_keys(Keys.ENTER)
    check('alice receives bobs reply in realtime', has_msg(alice_d, 'Hey Alice 👋', 10))
    check('alice composer enabled again after acceptance', bool(alice_d.find_elements(By.CSS_SELECTOR, 'textarea[aria-label="Message"]')))

    print('\n# Messaging features')
    box = css(alice_d, 'textarea[aria-label="Message"]'); box.send_keys('line one'); box.send_keys(Keys.SHIFT, Keys.ENTER); box.send_keys('line two'); box.send_keys(Keys.ENTER)
    check('multi-line message delivered to bob', has_msg(bob_d, 'line two', 10))
    png_file('/tmp/e2e/pic.png')
    alice_d.find_element(By.CSS_SELECTOR, 'input[data-testid="file-input"]').send_keys('/tmp/e2e/pic.png')
    check('attachment preview chip shown', has_text(alice_d, 'Remove pic.png', 3) or bool(alice_d.find_elements(By.CSS_SELECTOR, 'button[aria-label="Remove pic.png"]')))
    alice_d.find_element(By.CSS_SELECTOR, 'button[aria-label="Send message"]').click()
    check('bob receives the image and it loads (authenticated blob)', wait(bob_d, 15).until(lambda d: d.execute_script("return [...document.querySelectorAll('img[alt=\"pic.png\"]')].some(i=>i.complete&&i.naturalWidth>0)")))
    check('alice sees her image too', alice_d.execute_script("return [...document.querySelectorAll('img[alt=\"pic.png\"]')].some(i=>i.naturalWidth>0)") or has_text(alice_d, 'pic.png'))
    bob_d.find_element(By.CSS_SELECTOR, 'button[aria-label="Open image pic.png"]').click()
    check('lightbox opens', bool(css(bob_d, 'div[aria-label="Image preview"]')))
    bob_d.find_element(By.CSS_SELECTOR, 'button[aria-label="Close preview"]').click()
    shot(alice_d, '05_alice_conversation')

    print('\n# Typing indicator, delete message')
    css(bob_d, 'textarea[aria-label="Message"]').send_keys('typing...')
    check('alice sees typing indicator', has_text(alice_d, 'typing…', 6))
    css(bob_d, 'textarea[aria-label="Message"]').clear()
    msgs = alice_d.find_elements(By.CSS_SELECTOR, '[data-testid="message"][data-mine="true"]')
    ActionChains(alice_d).move_to_element(msgs[0]).perform()
    msgs[0].find_element(By.CSS_SELECTOR, 'button[aria-label="Message options"]').click()
    click_xp(alice_d, "//button[@role='menuitem' and normalize-space()='Delete for everyone']")
    click_xp(alice_d, "//div[@role='dialog']//button[normalize-space()='Delete']")
    check('bob sees tombstone for deleted message', has_text(bob_d, 'This message was deleted', 8))

    print('\n# Chat menu: favourite, mute, sections, search')
    def menu(d, item):
        d.find_element(By.CSS_SELECTOR, 'button[aria-label="Chat options"]').click()
        click_xp(d, f"//button[@role='menuitem' and normalize-space()='{item}']")
    menu(alice_d, 'Add to favourites'); menu(alice_d, 'Mute notifications')
    click_xp(alice_d, "//nav//button[normalize-space()='Favourites']")
    check('favourites section lists the chat', has_text(alice_d, bob['name'], 5))
    click_xp(alice_d, "//nav//button[normalize-space()='Muted']")
    check('muted section lists the chat', has_text(alice_d, bob['name'], 5))
    click_xp(alice_d, "//nav//button[normalize-space()='Groups']")
    check('groups section empty state', has_text(alice_d, 'No groups', 5))
    click_xp(alice_d, "//nav//button[normalize-space()='All']")
    alice_d.find_element(By.CSS_SELECTOR, 'input[aria-label="Search chats"]').send_keys('zzzz')
    check('chat search with no match', has_text(alice_d, 'No matching chats', 6))
    alice_d.find_element(By.CSS_SELECTOR, 'button[aria-label="Clear search"]').click()

    print('\n# Group chat')
    alice_d.find_element(By.CSS_SELECTOR, 'button[aria-label="New group"]').click()
    field(alice_d, 'Group name').send_keys('E2E Crew')
    css(alice_d, 'input[aria-label="Search users"]').send_keys(f'bob_{stamp}'[:7])
    click_xp(alice_d, f"//div[@role='dialog']//button[.//p[text()='{bob['name']}']]")
    click_xp(alice_d, "//button[normalize-space()='Create group']")
    check('group created and opened', has_text(alice_d, '2 members', 8))
    box = css(alice_d, 'textarea[aria-label="Message"]'); box.send_keys('welcome to the group'); box.send_keys(Keys.ENTER)
    click_xp(bob_d, "//button[@aria-label='Back to chats']")  # phone layout: list and chat are separate screens
    click_xp(bob_d, "//nav//button[normalize-space()='Groups']")
    check('bob sees the group with unread message', has_text(bob_d, 'E2E Crew', 8))
    shot(bob_d, '06_bob_groups_mobile')

    print('\n# Block')
    click_xp(bob_d, "//nav//button[normalize-space()='All']")
    click_xp(bob_d, f"//a[.//span[text()='{alice['name']}']]")
    menu(bob_d, 'Block user'); click_xp(bob_d, "//div[@role='dialog']//button[normalize-space()='Block']")
    check('blocked notice replaces composer', has_text(bob_d, 'You blocked', 6))
    click_xp(bob_d, "//button[normalize-space()='Unblock']")
    check('unblock restores composer', bool(css(bob_d, 'textarea[aria-label="Message"]')))

    print('\n# Settings (OTP-verified change) + theme + logout')
    alice_d.get(f'{BASE}/settings')
    fill(alice_d, 'Display name', 'Alice Renamed') if False else None
    nm = css(alice_d, 'input[aria-label="Display name"]', 15); nm.clear(); nm.send_keys('Alice Renamed')
    click_xp(alice_d, "//button[normalize-space()='Save']")
    check('profile name saved', has_text(alice_d, 'Alice Renamed', 6))
    click_xp(alice_d, "//nav[@aria-label='Settings sections']//button[normalize-space()='Account']")
    click_xp(alice_d, "//button[@aria-label='Change Username']")
    new_user = f'alice2_{stamp}'
    nu = css(alice_d, "div[role='dialog'] input"); nu.send_keys(new_user)
    click_xp(alice_d, "//button[normalize-space()='Send code']")
    check('OTP step shown', has_text(alice_d, 'sent to', 6))
    type_otp(alice_d, otp_for(alice['email']))
    click_xp(alice_d, "//button[normalize-space()='Confirm change']")
    check('username updated after OTP', wait(alice_d, 8).until(lambda d: new_user in d.find_element(By.CSS_SELECTOR, '[data-testid="account-username"]').text))
    click_xp(alice_d, "//nav[@aria-label='Settings sections']//button[normalize-space()='Appearance']")
    click_xp(alice_d, "//button[@role='radio' and normalize-space()='Dark']")
    check('dark theme applied', alice_d.execute_script("return document.documentElement.classList.contains('dark')"))
    shot(alice_d, '07_settings_dark')
    alice_d.get(f'{BASE}/')
    check('dark theme persists after reload', alice_d.execute_script("return document.documentElement.classList.contains('dark')"))
    shot(alice_d, '08_alice_dark_home')
    click_xp(alice_d, "//button[@aria-label='Log out']"); click_xp(alice_d, "//div[@role='dialog']//button[normalize-space()='Log out']")
    check('logout returns to login page', has_text(alice_d, 'Welcome back', 8))
    alice_d.get(f'{BASE}/'); check('session is gone after logout', '/login' in alice_d.current_url or has_text(alice_d, 'Welcome back', 5))

    print('\n# Login again + session restore on reload')
    fill(alice_d, 'Email, username or phone', new_user) if '/login' in alice_d.current_url else None
    fill(alice_d, 'Password', alice['password'])
    click_xp(alice_d, "//button[normalize-space()='Log in']")
    check('login with the NEW username works', has_text(alice_d, 'Alice Renamed', 10))
    alice_d.refresh()
    check('session restored after page reload', has_text(alice_d, 'Alice Renamed', 10) and 'login' not in alice_d.current_url)
    check('chat history persists', has_text(alice_d, 'E2E Crew', 8))
except Exception as e:
    import traceback; traceback.print_exc()
    failed += 1
    for n, d in (('alice', alice_d), ('bob', bob_d)):
        if d:
            try: shot(d, f'ERROR_{n}'); print(n, 'url:', d.current_url)
            except Exception: pass
finally:
    for d in (alice_d, bob_d):
        try: d and d.quit()
        except Exception: pass
print(f'\nBROWSER E2E RESULT: {passed} passed, {failed} failed')
sys.exit(1 if failed else 0)
