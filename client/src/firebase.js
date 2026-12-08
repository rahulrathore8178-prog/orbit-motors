// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
    apiKey: "AIzaSyDGp28C_H3LVAx1nM7srSHlGiRxLI2OMew",
    authDomain: "orbit-motors.firebaseapp.com",
    projectId: "orbit-motors",
    storageBucket: "orbit-motors.firebasestorage.app",
    messagingSenderId: "398990697511",
    appId: "1:398990697511:web:297644dff9462617dada02",
    measurementId: "G-4M02EC3TFH"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);