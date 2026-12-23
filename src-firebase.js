// `npm run firebase` junta só estas funções em firebase.js, que o site carrega.
export { initializeApp } from 'firebase/app';
export {
  getAuth, connectAuthEmulator, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signInWithPopup, GoogleAuthProvider, sendEmailVerification, sendPasswordResetEmail, signOut, deleteUser,
} from 'firebase/auth';
export {
  getFirestore, connectFirestoreEmulator, doc, collection, getDoc, getDocs, query, where, getCount, orderBy, limit, setDoc, updateDoc, deleteDoc,
  writeBatch, serverTimestamp, Timestamp, setLogLevel,
} from 'firebase/firestore/lite';
