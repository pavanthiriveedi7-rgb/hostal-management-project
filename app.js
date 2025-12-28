import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, collection, addDoc, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// Your verified Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyAYGWatqj805wrpM1qdkRRXb4oXHE5N9Xc",
  authDomain: "myhostalapp-b6a0d.firebaseapp.com",
  projectId: "myhostalapp-b6a0d",
  storageBucket: "myhostalapp-b6a0d.firebasestorage.app",
  messagingSenderId: "797143495426",
  appId: "1:797143495426:web:cd37c5da2638538ea9c81b",
  measurementId: "G-6XF0BEZ3F2"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
window.currentUser = null;

// --- NAVIGATION & UI ---
window.showView = (id) => {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    if(id === 'signupPage') loadWardenDropdown();
};

window.toggleWardenSelect = () => {
    const role = document.getElementById('signupRole').value;
    document.getElementById('wardenSelectContainer').style.display = role === 'student' ? 'block' : 'none';
};

window.toggleMealOptions = () => {
    const s = document.getElementById('attendanceStatus').value;
    document.getElementById('mealSelectionSection').style.display = s === 'absent' ? 'none' : 'block';
    document.getElementById('leaveProofSection').style.display = s === 'absent' ? 'block' : 'none';
};

// --- AUTH & SIGNUP ---
async function loadWardenDropdown() {
    const q = query(collection(db, "users"), where("role", "==", "warden"));
    const snap = await getDocs(q);
    document.getElementById('assignWardenId').innerHTML = snap.docs.map(d => `<option value="${d.data().user}">${d.data().name}</option>`).join('');
}

window.handleSignup = async () => {
    const role = document.getElementById('signupRole').value;
    const roll = document.getElementById('regRollNo').value;
    const name = document.getElementById('regName').value;
    const user = document.getElementById('regUser').value;
    const pass = document.getElementById('regPass').value;
    const warden = role === 'student' ? document.getElementById('assignWardenId').value : "";

    if(!user || !pass || !name) return alert("Fill all fields");
    await addDoc(collection(db, "users"), { roll, name, user, pass, role, warden });
    alert("Registered successfully!");
    showView('loginPage');
};

window.handleLogin = async () => {
    const role = document.getElementById('loginRole').value;
    const u = document.getElementById('username').value;
    const p = document.getElementById('password').value;

    const q = query(collection(db, "users"), where("user", "==", u), where("pass", "==", p), where("role", "==", role));
    const snap = await getDocs(q);
    if(snap.empty) return alert("Invalid Login");
    
    currentUser = snap.docs[0].data();
    showView(role === 'student' ? 'studentApp' : 'wardenApp');
    if(role === 'student') document.getElementById('studentNameDisplay').innerText = currentUser.name;
    else refreshWardenDashboard();
};

// --- DATA LOGGING ---
window.submitDailyStatus = async () => {
    const btn = document.getElementById('submitBtn');
    btn.innerText = "Syncing Cloud..."; btn.disabled = true;
    const status = document.getElementById('attendanceStatus').value;
    const date = new Date().toLocaleDateString();
    let entry = { roll: currentUser.roll, name: currentUser.name, warden: currentUser.warden, status, date, ts: Date.now() };

    if(status === 'absent') {
        const file = document.getElementById('absentProof').files[0];
        if(!file) { alert("Proof required"); btn.disabled = false; return; }
        entry.letter = document.getElementById('leaveLetter').value;
        entry.proof = await toBase64(file);
    }
    await addDoc(collection(db, "logs"), entry);
    alert("Submitted to Cloud!");
    btn.innerText = "Submit Today's Status"; btn.disabled = false;
};

// --- WARDEN DASHBOARD ---
window.refreshWardenDashboard = async () => {
    const today = new Date().toLocaleDateString();
    document.getElementById('todayDisplay').innerText = today;
    const q = query(collection(db, "logs"), where("date", "==", today), where("warden", "==", currentUser.user));
    const snap = await getDocs(q);
    const logs = snap.docs.map(d => d.data()).sort((a,b) => a.roll.localeCompare(b.roll, undefined, {numeric: true}));

    document.getElementById('statClg').innerText = logs.filter(l => l.status === 'clg').length;
    document.getElementById('statHalf').innerText = logs.filter(l => l.status === 'half').length;
    document.getElementById('statAbsent').innerText = logs.filter(l => l.status === 'absent').length;

    document.getElementById('wardenData').innerHTML = logs.map(l => `
        <tr><td>${l.roll}</td><td>${l.name}</td><td>${l.status.toUpperCase()}</td>
        <td>${l.status === 'absent' ? `<button onclick="viewProof('${l.ts}')">View</button>` : '-'}</td></tr>`).join('');
};

window.generateQR = () => {
    const url = window.location.href.split('?')[0] + "?mode=signup";
    document.getElementById('modalTitle').innerText = "Registration QR";
    document.getElementById('modalMedia').innerHTML = `<img src="https://chart.googleapis.com/chart?chs=250x250&cht=qr&chl=${encodeURIComponent(url)}">`;
    document.getElementById('mainModal').style.display = 'block';
};

window.viewProof = async (ts) => {
    const q = query(collection(db, "logs"), where("ts", "==", parseInt(ts)));
    const snap = await getDocs(q);
    const log = snap.docs[0].data();
    document.getElementById('modalTitle').innerText = "Evidence";
    document.getElementById('modalText').innerText = log.letter;
    document.getElementById('modalMedia').innerHTML = log.proof.includes('video') ? `<video src="${log.proof}" controls width="100%"></video>` : `<img src="${log.proof}" width="100%">`;
    document.getElementById('mainModal').style.display = 'block';
};

window.closeModal = () => document.getElementById('mainModal').style.display = 'none';
window.logout = () => location.reload();
const toBase64 = f => new Promise(r => { const rd = new FileReader(); rd.readAsDataURL(f); rd.onload = () => r(rd.result); });

window.onload = () => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('mode') === 'signup') showView('signupPage');
};