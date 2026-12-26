const form = document.querySelector('#agent-form');
const promptInput = document.querySelector('#prompt');
const timeline = document.querySelector('#timeline');
const resultBox = document.querySelector('#result');
const status = document.querySelector('#status');

document.querySelectorAll('[data-prompt]').forEach((button) => button.addEventListener('click', () => { promptInput.value = button.dataset.prompt; promptInput.focus(); }));
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  timeline.replaceChildren(); resultBox.textContent = ''; status.classList.add('busy'); status.lastChild.textContent = ' THINKING';
  const add = (name, detail) => { const item = document.createElement('li'); item.className = 'event'; item.textContent = name; const sub = document.createElement('small'); sub.textContent = detail || ''; item.append(sub); timeline.append(item); };
  try {
    const response = await fetch(`${window.TASKIES_API_URL}/agent/run`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: promptInput.value, simulatePrimaryOutage: document.querySelector('#outage').checked }) });
    if (!response.ok) throw new Error(`Agent returned ${response.status}`);
    const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = '';
    while (true) {
      const { value, done } = await reader.read(); buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      const events = buffer.split('\n\n'); buffer = events.pop();
      for (const block of events) {
        const type = block.match(/^event: (.+)$/m)?.[1]; const data = JSON.parse(block.match(/^data: (.+)$/m)?.[1] || '{}');
        if (type === 'thinking') add('Router is reading the request', 'intent only · rules stay in code');
        if (type === 'tool_selected') add(`Tool selected: ${data.tool}`, `answered by ${data.tier}`);
        if (type === 'tool_result') add('Deterministic tool result', `demo data · ${data.tier}`);
        if (type === 'final_response') resultBox.textContent = data.message;
      }
      if (done) break;
    }
    status.classList.remove('busy'); status.lastChild.textContent = ' DONE';
  } catch (error) { status.classList.remove('busy'); status.lastChild.textContent = ' OFFLINE'; add('Agent is waking up or unavailable', 'Check the API server and try again.'); resultBox.textContent = error.message; }
});

document.querySelectorAll('.buddy').forEach((buddy) => {
  const hop = () => { buddy.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-28px) rotate(-7deg)' }, { transform: 'translateY(0)' }], { duration: 420, easing: 'ease-out' }); };
  buddy.addEventListener('click', hop); buddy.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); hop(); } });
});

// Load the single WebGL scene after first paint; the CSS scene remains the usable fallback.
const loadScene = async () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
    const canvas = document.querySelector('#buddy-canvas'); const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(38, canvas.clientWidth / canvas.clientHeight, .1, 100); camera.position.set(0, 0, 7);
    const light = new THREE.HemisphereLight(0xffffff, 0x6c7665, 2.5); scene.add(light);
    const makeBuddy = (x, y, color, phase) => { const group = new THREE.Group(); group.position.set(x, y, 0); const body = new THREE.Mesh(new THREE.SphereGeometry(.37, 24, 18), new THREE.MeshStandardMaterial({ color, roughness: .48 })); body.scale.set(1, .88, .7); group.add(body); for (const eyeX of [-.13, .13]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0x18231e })); eye.position.set(eyeX, .035, .25); group.add(eye); } group.userData.phase = phase; scene.add(group); return group; };
    const buddies = [makeBuddy(-1.65, .52, 0xf27651, 0), makeBuddy(1.65, .78, 0xaaa0df, 1.3)];
    let pointerX = 0; canvas.parentElement.addEventListener('pointermove', (event) => { pointerX = (event.clientX / innerWidth - .5) * .15; });
    let visible = true; const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }); observer.observe(canvas);
    let frame; const draw = (time) => { frame = requestAnimationFrame(draw); if (document.hidden || !visible) return; buddies.forEach((buddy) => { buddy.position.y += Math.sin(time * .0018 + buddy.userData.phase) * .0015; buddy.rotation.y = pointerX; }); renderer.render(scene, camera); }; draw(0);
    document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(frame); else draw(0); });
  } catch { /* CSS characters remain as the static fallback when WebGL/CDN is unavailable. */ }
};
if ('requestIdleCallback' in window) requestIdleCallback(loadScene, { timeout: 1800 }); else setTimeout(loadScene, 800);
