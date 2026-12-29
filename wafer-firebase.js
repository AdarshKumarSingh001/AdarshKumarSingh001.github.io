/* ============================================================
   FIREBASE AUTH + FIRESTORE BRIDGE FOR THE WAFER WALL
   Loads config from ./firebase-applet-config.json (projectId +
   firestoreDatabaseId) and connects directly to portfolio-wafer-db
   via the official Google Firebase v11 Web SDK (no build step).
   ============================================================ */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
import {
  getFirestore,
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';

const ADMIN_EMAIL = 'adarshkumar.ak84@gmail.com';

const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
};

async function initWaferFirebase() {
  const res = await fetch('./firebase-applet-config.json', { cache: 'no-store' });
  if (!res.ok) throw new Error('Unable to load firebase-applet-config.json');
  const config = await res.json();

  const app = initializeApp(config);
  const db = config.firestoreDatabaseId
    ? getFirestore(app, config.firestoreDatabaseId)
    : getFirestore(app);
  const auth = getAuth(app);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  function handleFirestoreError(error, operationType, path) {
    const u = auth.currentUser;
    const errInfo = {
      error: error instanceof Error ? error.message : String(error),
      operationType,
      path,
      authInfo: {
        userId: u ? u.uid : null,
        email: u ? u.email : null,
        emailVerified: u ? u.emailVerified : null,
        isAnonymous: u ? u.isAnonymous : null,
        tenantId: u ? u.tenantId : null,
        providerInfo: u && u.providerData
          ? u.providerData.map((p) => ({ providerId: p.providerId, email: p.email }))
          : []
      }
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    const wrapped = new Error(errInfo.error);
    wrapped.firestoreInfo = errInfo;
    return wrapped;
  }

  function mapDoc(snap) {
    const d = snap.data() || {};
    const ts = d.createdAt && typeof d.createdAt.toDate === 'function'
      ? d.createdAt.toDate().toISOString()
      : (typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString());
    const kind = d.kind === 'draw' ? 'draw' : (d.kind === 'gif' ? 'gif' : 'note');
    return {
      id: snap.id,
      authorUid: d.authorUid || '',
      kind,
      name: d.name || 'Visitor',
      text: d.text || '',
      image: d.image || '',
      gifUrl: d.gifUrl || '',
      caption: d.caption || '',
      createdAt: ts
    };
  }

  const marksCol = collection(db, 'marks');
  let currentUser = null;
  const authListeners = new Set();

  onAuthStateChanged(auth, (user) => {
    currentUser = user;
    authListeners.forEach((fn) => {
      try { fn(user); } catch (_) {}
    });
  });

  const api = {
    isRemote: true,
    isAdmin(user) {
      const u = user || currentUser;
      return !!(u && u.emailVerified && u.email === ADMIN_EMAIL);
    },
    getUser() {
      return currentUser;
    },
    onAuth(fn) {
      authListeners.add(fn);
      fn(currentUser);
      return () => authListeners.delete(fn);
    },
    async signIn() {
      // Normalize 127.0.0.1 -> localhost so Firebase Auth authorized domains match
      const standaloneUrl = new URL(window.location.href);
      if (standaloneUrl.hostname === '127.0.0.1') {
        standaloneUrl.hostname = 'localhost';
        window.location.replace(standaloneUrl.toString());
        return null;
      }
      const cred = await signInWithPopup(auth, provider);
      return cred.user;
    },
    async signOut() {
      await signOut(auth);
    },
    subscribe(onData, onErr) {
      const q = query(marksCol, orderBy('createdAt', 'desc'), limit(100));
      return onSnapshot(
        q,
        (snap) => onData(snap.docs.map(mapDoc)),
        (err) => {
          const wrapped = handleFirestoreError(err, OperationType.LIST, 'marks');
          if (onErr) onErr(wrapped);
        }
      );
    },
    async addMark(input) {
      let user = auth.currentUser;
      if (!user) {
        user = await this.signIn();
        if (!user) throw new Error('Sign in with Google to pin your mark.');
      }
      const kind = input.kind === 'draw' ? 'draw' : (input.kind === 'gif' ? 'gif' : 'note');
      const payload = {
        authorUid: user.uid,
        name: String(input.name || user.displayName || 'Visitor').trim().slice(0, 32),
        kind,
        createdAt: serverTimestamp()
      };
      if (kind === 'note') {
        payload.text = String(input.text || '').trim().slice(0, 160);
      } else if (kind === 'draw') {
        payload.image = String(input.image || '');
      } else {
        payload.gifUrl = String(input.gifUrl || '').trim().slice(0, 500);
        const cap = String(input.caption || '').trim().slice(0, 80);
        if (cap) payload.caption = cap;
      }
      try {
        const ref = await addDoc(marksCol, payload);
        return {
          id: ref.id,
          authorUid: payload.authorUid,
          kind: payload.kind,
          name: payload.name,
          text: payload.text || '',
          image: payload.image || '',
          gifUrl: payload.gifUrl || '',
          caption: payload.caption || '',
          createdAt: new Date().toISOString()
        };
      } catch (err) {
        throw handleFirestoreError(err, OperationType.CREATE, 'marks');
      }
    },
    async deleteMark(id) {
      try {
        await deleteDoc(doc(db, 'marks', id));
      } catch (err) {
        throw handleFirestoreError(err, OperationType.DELETE, `marks/${id}`);
      }
    }
  };

  window.__waferFirebase = api;
  window.dispatchEvent(new CustomEvent('wafer:firebase-ready', { detail: api }));
}

initWaferFirebase().catch((err) => {
  console.error('Wafer Firebase init failed:', err);
  window.dispatchEvent(new CustomEvent('wafer:firebase-error', { detail: err }));
});
