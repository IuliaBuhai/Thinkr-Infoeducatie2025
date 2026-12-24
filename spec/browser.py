"""Run after serving the repository at localhost:8412. Browser fixtures never access Firebase."""
from playwright.sync_api import sync_playwright
import os

base = 'http://127.0.0.1:8412/'
mock = """
export const auth={currentUser:{uid:'demo',getIdToken:async()=> 'fixture'}}, db={};
export function onAuthStateChanged(a,cb){cb(location.pathname.startsWith('/auth/')||location.search==='?guest'?null:auth.currentUser)}
export const signOut=async()=>{}, createUserWithEmailAndPassword=async()=>({user:auth.currentUser}),
signInWithEmailAndPassword=async()=>{}, sendPasswordResetEmail=async()=>{};
export const doc=(...a)=>a,collection=doc,query=doc,where=doc,orderBy=doc,limit=doc,
getDocs=async()=>({docs:[],empty:true,forEach:()=>{}}),
getDoc=async()=>({exists:()=>true,data:()=>({name:'Ana',username:'ana'})}),
addDoc=async()=>({id:'demo'}),setDoc=async()=>{},updateDoc=async()=>{};
"""
def route(r):
    url=r.request.url
    if url.endswith('/auth/firebase.js') or 'gstatic.com/firebasejs/' in url:
        r.fulfill(body=mock,content_type='application/javascript',headers={'Access-Control-Allow-Origin':'*'})
    elif '/.netlify/functions/' in url:
        assert r.request.headers.get('authorization')=='Bearer fixture'
        if url.endswith('generateTests'):
            data={'title':'Demo','questions':[dict(question='2+2?',options=['4','0','1','2'],correctIndex=0,explanation='2+2=4')]*10}
        else:
            data={'plan':[{'day':1,'tasks':[dict(title='Recapitulare',description='Descriere',duration=5)]}]}
        r.fulfill(json=data)
    elif url.startswith(base):
        r.continue_()
    else:
        r.fulfill(body='',content_type='application/javascript')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-proxy-server'])
    p=browser.new_page()
    p.set_default_timeout(3000)
    p.route('**/*',route)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    routes=['dashboard.html','plans/personalisedPlans.html','tests/tests.html','articles/articole.html','learning/styles.html']
    for width in [1440,390]:
        p.set_viewport_size(dict(width=width,height=920))
        for path in ['', 'auth/signup.html','auth/login.html','auth/reset.html']+routes:
            p.goto(base+path)
            if path in routes:p.wait_for_selector('#loader',state='hidden')
            print(width,path,p.evaluate('document.documentElement.scrollWidth'),errors,flush=True)
            assert p.evaluate('document.documentElement.scrollWidth') <= width
            if not path:
                p.screenshot(path='docs/'+('desktop' if width>500 else 'mobile')+'.png')
                p.locator('#steps input').nth(1).check()
                assert p.inner_text('#count')=='2 din 3'
                p.click('#focus')
                p.wait_for_function("document.querySelector('#clock').textContent==='24:59'")
                p.click('#toggle')
                p.click('#practice')
                p.locator('#answers button').first.click()
                assert 'Mai încearcă' in p.inner_text('#feedback')
                p.locator('#answers button').nth(1).click()
                assert 'Corect' in p.inner_text('#feedback')
                p.click('#restart')
                assert p.inner_text('#count')=='1 din 3'
            if path=='dashboard.html':
                for field in ['grade','subject','title']:p.fill('#'+field,'Info')
                p.click('#StudyPlanForm button')
                p.wait_for_selector('#planOutput .task')
            if path=='tests/tests.html':
                for field in ['clasa','materie','titlu','detalii']:p.fill('#'+field,'Info')
                p.click('#generateTest button')
                p.wait_for_selector('#testForm .question-block')
                assert p.locator('#testForm .question-block').count()==10
                p.locator('#testForm input[value="0"]').evaluate_all("inputs => inputs.forEach(input=>input.checked=true)")
                p.locator('#testForm').evaluate("form=>form.requestSubmit()")
                p.wait_for_selector('#testResults .test-percentage')
                assert p.inner_text('#testResults .test-percentage')=='100%'
    p.goto(base+"ThinkR-Demo.html")
    p.click("#focus")
    assert p.inner_text("#toggle")=="Pauză"
    p.click("#restart")
    for path in routes:
        p.goto(base+path+'?guest')
        p.wait_for_url(base+'auth/login.html')
    assert not errors,errors
    browser.close()
    print("Browser checks passed")
