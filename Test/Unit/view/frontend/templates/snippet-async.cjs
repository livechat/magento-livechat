const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(0, 'utf8');
const tags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];

assert.ok(tags.length > 0);
assert.ok(tags.every(tag => !/\bsrc\s*=/.test(tag[1]) || /\basync\b/.test(tag[1])),
    'Visitor request must not block the HTML parser');

for (const scenario of ['customer', 'guest', 'error', 'missing-data', 'async-init', 'early-init']) {
    const scripts = [];
    const variables = [];
    let subscriber;
    let count = 2;
    const cart = () => ({ summary_count: count });
    cart.subscribe = callback => { subscriber = callback; };
    const context = {
        document: {
            createElement: tag => { assert.equal(tag, 'script'); return {}; },
            head: { appendChild: script => { scripts.push(script); } }
        },
        localStorage: { getItem: () => null, setItem: () => {} },
        require: (modules, callback) => {
            assert.deepEqual(Array.from(modules), ['Magento_Customer/js/customer-data']);
            callback({ get: section => { assert.equal(section, 'cart'); return cart; } });
        },
        XMLHttpRequest: function () {
            this.open = (method, url, async) => {
                assert.equal(method, 'GET');
                assert.equal(url, 'https://example.test/livechat/getcart?success=');
                assert.equal(async, true);
            };
            this.send = () => {
                this.readyState = 4;
                this.status = 200;
                this.responseText = '[]';
                this.onreadystatechange();
            };
        }
    };
    context.window = context;
    if (scenario === 'async-init' || scenario === 'early-init') context.__lc = { asyncInit: true };
    vm.createContext(context);
    for (const tag of tags) vm.runInContext(tag[2], context);

    const visitor = scripts.find(script => script.src.startsWith('https://example.test/livechat/getvisitor'));
    assert.ok(visitor, 'Visitor request must be created');
    assert.equal(visitor.src, 'https://example.test/livechat/getvisitor?a=1&___store=de',
        'Visitor URL must preserve query separators in JavaScript context');
    assert.deepEqual([...new URL(visitor.src).searchParams], [['a', '1'], ['___store', 'de']]);
    assert.equal(visitor.async, true);
    assert.equal(scripts.length, 1, 'Tracking must wait while visitor data is pending');
    context.LiveChatWidget.on('ready', () => {});
    assert.equal(context.LiveChatWidget._q[0][0], 'on', 'Widget calls must queue while visitor data is pending');
    if (scenario === 'early-init') {
        context.LiveChatWidget.init();
        assert.equal(scripts.length, 1, 'Manual initialization must also wait for visitor data');
    }
    assert.equal(typeof context.LC_API.on_after_load, 'function', 'Cart hook must be ready');
    context.LC_API.set_custom_variables = data => variables.push(data);

    if (scenario === 'customer') {
        vm.runInContext('var livechat_visitor_data = {name: "Customer", email: "customer@example.test"}', context);
    } else if (scenario === 'guest') {
        vm.runInContext('var livechat_visitor_data = []', context);
    }
    if (scenario === 'error') visitor.onerror();
    else visitor.onload();

    assert.equal(context.__lc.license, 1);
    assert.equal(context.__lc.integration_name, 'magento');
    assert.equal(context.__lc.product_name, 'livechat');
    assert.equal(typeof context.LiveChatWidget.init, 'function');
    assert.equal(context.__lc.visitor, context.livechat_visitor_data);
    if (scenario === 'async-init') {
        assert.equal(scripts.length, 1, 'Explicit asyncInit must remain respected');
        context.LiveChatWidget.init();
    }
    assert.equal(scripts.length, 2);
    assert.equal(scripts[1].src, 'https://cdn.livechatinc.com/tracking.js');
    assert.equal(scripts[1].async, true);
    context.LC_API.on_after_load();
    assert.equal(variables.length, 1);
    assert.equal(variables[0][0].name, 'Cart');
    assert.equal(variables[0][0].value, "customer's cart is empty");
    count = 3;
    subscriber();
    assert.equal(variables.length, 2, 'Cart changes must still refresh custom variables');
    console.log(`PASS ${scenario}: asynchronous visitor, ordered bootstrap, cart updates`);
}
