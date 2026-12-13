// Premium, long-form KYC flow (Groww-style)
// ✔ Compact steps + ✔ Left gradient illustration + ✔ Dark mode polish
// ✔ State management for all steps + ✔ Final API submit

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Select from "react-select";
import {
  CheckCircle,
  Upload,
  FileText,
  Video,
  ShieldCheck,
  Lock, Check
} from "lucide-react";
import { BarChart3, Loader2 } from "lucide-react";
import { deleteApiWithToken, getApiWithToken, postApiWithToken } from "../../api/api";
import { toastError, toastSuccess } from "../../utils/notifyCustom";
import { useQuery } from "@tanstack/react-query";
import {banks} from "../../utils/bank"
import { useNavigate, useSearchParams } from "react-router-dom";
import { nodeUrl, laravelUrl } from "../../utils/nodeApi";
import { validateKycStep } from "../../utils/FormSchema";
import { PAN_REGEX, bankFromIfsc, lookupPincode, panNameMismatch, readPan } from "../../utils/kycAutofill";
import { KYC_DEMO } from "../../utils/kycDemoData";
import { verdictFrom, verdictFromAddUcc, isKycVerified, reviewCopy, BSE_UNREACHABLE, VERIFIED_VERDICT } from "../../utils/kycVerdict";
import { uploadKycDocument } from "./uploadKycDocument";
import AadhaarSides from "./AadhaarSides";

const steps = ["Personal", "Bank", "Docs", "Nominee", "Review"];

export default function KYCFlow() {
  const [step, setStep] = useState(0);
  const [stepError, setStepError] = useState("");
  // field -> message; ek saath saari galtiyan dikhti hain, ek-ek karke nahi
  const [fieldErrors, setFieldErrors] = useState({});
  const [completedSteps, setCompletedSteps] = useState({});
  const [userStep, setUserStep] = useState()
const [loadingStep, setLoadingStep] = useState(false);
const [isUccCreated, setIsUccCreated] = useState(false)
const uccRequested = useRef(false)
const [uccResponseData, setUccResponseData] = useState()
const [customBank, setCustomBank] = useState("");
// BSE's verdict on the UCC, as relayed by Laravel (kyc/ucc_add or kyc/bse-status)
const [bseVerdict, setBseVerdict] = useState(null);
const [checkingBse, setCheckingBse] = useState(false);
const bseChecked = useRef(false);
// add_ucc ho gaya par Laravel ka ucc_add fail — UCC kahin store nahi hui. Ise yaad
// rakho, warna reload par wahi PAN par doosri UCC ban jati hai (USRWC003/004/005 wala bug).
const pendingUcc = useRef(null);
// add_ucc fail ho jaye to page ko hamesha ke liye spinner par mat chhodo
const [uccError, setUccError] = useState("");
// BSE ki field-level errors ({field, message, fix}). Pehle sirf message join kar ke
// dikhaya jata tha aur "Try again" wahi data dobara bhejta tha — yaani pincode jaisi
// galti se nikalne ka koi rasta hi nahi tha. Field rakhne se us step par wapas ja sakte hain.
const [uccErrors, setUccErrors] = useState([]);
const [retryTick, setRetryTick] = useState(0);

const navigate = useNavigate()
// QA 7.3 — Profile → Bank Account opens /kyc?step=bank: the bank step, with the saved
// account filled in, instead of the investor's next unfinished step.
const [searchParams] = useSearchParams()
const editBank = searchParams.get("step") === "bank"
// userData refetches (window focus, after a save) rerun the effect below; open the bank
// step once and leave navigation to Continue/Back after that.
const bankEditOpened = useRef(false)


const current = JSON.parse(localStorage.getItem("currentAccount"))
const userName = current?.name
const email = current?.email

const [docUploaded, setDocUploaded] = useState({
  pan: false,
  aadhaar: false,
  selfie: false
});

  const fetchUser = async () => {
    const url = `${import.meta.env.VITE_URL}${import.meta.env.VITE_USER_DATA}`;
    const res = await getApiWithToken(url);
  
    if (!(res?.status === 200 || res?.status === true)) {
      throw new Error(res?.data?.message || "Failed to fetch");
    }
  
    
    return res.data?.data;
  };
  
  
  const { data: userData, isLoading, error, refetch } = useQuery({
    queryKey: ["userData"],
    queryFn: fetchUser,
  });

//! this is to check user kyc step and redirect diretly to that step
    useEffect(() => {

      const currentStep = userData?.kyc_steps

      const saved = userData?.bank_accounts?.[0]
      const openBank = Boolean(editBank && userData)
      if (openBank && !bankEditOpened.current) {
        bankEditOpened.current = true
        setStep(1)
        setKycData((prev) => ({
          ...prev,
          // kyc/bank requires account_holder_name, which the bank step takes from `name`.
          name: prev.name || saved?.account_holder_name || userData?.name || "",
          bankName: saved?.bank_name || "",
          accountNo: saved?.account_number || "",
          ifsc: saved?.ifsc_code || "",
        }))
      }

      if(!currentStep) return

      if (!openBank) setStep(currentStep < 4 ? currentStep + 1 : currentStep);
      setUserStep(currentStep +1 )

      setCompletedSteps((prev) => {
        const updated = {...prev}
        
        for (let i = 0; i <= (currentStep < 4 ? currentStep : currentStep - 1); i++) {
         updated[i] = true;
      }
        return updated
      })

      
    },[userData, editBank])

    const {data} = useQuery({
      queryKey: ["ucc"],
      queryFn: fetchUser
    })


  //  CENTRAL KYC STATE
  const [kycData, setKycData] = useState({
    pan: "",
    // aadhar aur fName yahan the hi nahi — dono inputs uncontrolled chal rahe the
    aadhar: "",
    fName: "",
    dob: "",
    name: "",
    gender: "",
    mStatus: "",
    addrss1: "",
    addrss2: "",
    // addrss3: "",
    occupation: "",
    income: "",
    city: "",
    state: "",
    pin: "",
    bankName: "",
    accountNo: "",
    ifsc: "",
    nomineeName: "",
    nomineeRelation: "",
    nomineePercentage: "",
    documentA: null,
    documentP: null,
    // video: null,
  });

  // pan Image,
  // add line 1, 2, 3
  // pin code,
  // marital status,
  // fathers name

  // A field's error is only ever cleared by the next Continue, so "City is required" stayed
  // under a filled City box and "Enter a valid 6-digit India pincode" stayed under 110001.
  // Editing a field is the investor answering that complaint; drop it then.
  const clearError = (key) =>
    setFieldErrors((prev) => (key in prev ? Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)) : prev));

  const update = (key, value) => {
    clearError(key);
    setKycData((prev) => {
      const next = { ...prev, [key]: value };
      // An IFSC's first four characters ARE the bank code, so picking the bank out of a
      // 30-item dropdown is work the investor should never have to do. Offline table, no
      // API — see bankFromIfsc.
      if (key === "ifsc") {
        const bank = bankFromIfsc(value);
        if (bank) next.bankName = bank;
      }
      return next;
    });
  };

  const removeBank = async () => {
    const bank = userData?.bank_accounts?.[0];
    if (!bank || !window.confirm("Remove this bank account? You will need to add and verify a bank account before investing.")) return;
    setLoadingStep(true);
    try {
      const res = await deleteApiWithToken(`${import.meta.env.VITE_URL}/kyc/bank/${bank.id}`);
      if (!res?.data?.status) return;
      setKycData((prev) => ({ ...prev, bankName: "", accountNo: "", ifsc: "" }));
      setCustomBank("");
      toastSuccess(res.data.message);
      await refetch();
    } finally {
      setLoadingStep(false);
    }
  };

  // Pincode → city + state, from India Post's free keyless endpoint. Fires once per
  // pincode; a failed lookup leaves both fields editable and never blocks the step.
  const pinLookedUp = useRef("");
  useEffect(() => {
    const pin = String(kycData.pin || "").trim();
    if (pin.length !== 6 || pinLookedUp.current === pin) return;
    pinLookedUp.current = pin;
    let cancelled = false;
    lookupPincode(pin).then((found) => {
      if (cancelled || !found) return;
      setKycData((prev) => (prev.pin === pin ? { ...prev, city: found.city, state: found.state } : prev));
      // These two were just filled in for the investor, so any complaint about them is
      // now stale — they never typed in the boxes, so `update` would not have cleared it.
      clearError("city");
      clearError("state");
    });
    return () => {
      cancelled = true;
    };
  }, [kycData.pin]);

  // SRS §3 — once a PAN is verified it stops being freely editable. The server is what
  // enforces that (it refuses to move the value and raises a request instead); this only
  // makes the form tell the truth about it rather than pretending the edit worked.
  const panLocked = Boolean(userData?.profile?.pan_verified);
  const [panChange, setPanChange] = useState(null);
  useEffect(() => {
    if (!panLocked) return;
    let cancelled = false;
    getApiWithToken(`${import.meta.env.VITE_URL}/kyc/pan-change`)
      .then((res) => {
        if (!cancelled) setPanChange(res?.data || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [panLocked]);

  // PAN → name / DOB / address, via the server-side lookup proxy. The provider key lives
  // in Laravel's .env and never reaches the browser; when no provider is configured the
  // route answers `data: null` and this quietly does nothing. Everything else on this
  // page autofills without it.
  const panLookedUp = useRef("");
  const [panLookupBusy, setPanLookupBusy] = useState(false);
  useEffect(() => {
    const pan = String(kycData.pan || "").trim().toUpperCase();
    if (!PAN_REGEX.test(pan) || panLookedUp.current === pan) return;
    panLookedUp.current = pan;
    let cancelled = false;
    setPanLookupBusy(true);
    postApiWithToken(`${import.meta.env.VITE_URL}/kyc/pan-lookup`, { pan }, { silent: true })
      .then((res) => {
        const found = res?.data;
        if (cancelled || !found) return;
        // Only fill what is still blank — never overwrite something the investor typed.
        setKycData((prev) => ({
          ...prev,
          name: prev.name || found.name || "",
          dob: prev.dob || found.dob || "",
          fName: prev.fName || found.father_name || "",
          addrss1: prev.addrss1 || found.address_line1 || "",
          addrss2: prev.addrss2 || found.address_line2 || "",
          city: prev.city || found.city || "",
          state: prev.state || found.state || "",
          pin: prev.pin || found.pincode || "",
        }));
        toastSuccess("Details fetched from your PAN");
      })
      .finally(() => {
        if (!cancelled) setPanLookupBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [kycData.pan]);

//   const handlePrimaryAction = () => {
//   const error = validateStep(step, kycData);
//   if (error) {
//     setStepError(error);
//     return;
//   }

//   setStepError("");

//   if (step < 4) {
//     setStep(step + 1);
//   } else {
//     submitKYC();
//   }
// };

const handlePrimaryAction = async () => {
  const errors = validateKycStep(step, kycData);
  if (Object.keys(errors).length) {
    setFieldErrors(errors);
    setStepError("Please fix the highlighted fields.");
    return;
  }

  setFieldErrors({});
  setStepError("");

  try {
    setLoadingStep(true);

    const res = await callStepApi(step, kycData); //  get response

    //  check API success properly
    if (res?.status === true || res?.status === 200) {

      //  mark step success (green)
      setCompletedSteps((prev) => ({
        ...prev,
        [step]: true,
      }));

      // `refetch` was destructured from the query and never called, so `userData` kept the
      // values loaded when the page opened. The UCC payload reads its address, PAN and
      // bank details from there — meaning a corrected pincode was saved to the profile and
      // then the OLD one was sent to BSE anyway, and the same rejection came back. Pull the
      // fresh record before moving on.
      await refetch();

      if (editBank && step === 1) {
        toastSuccess(res.message || "Bank details saved");
        navigate("/profile");
        return;
      }

      //  move to next step
      if (step < 4) {
        setStep(step + 1);
      } else {
        submitKYC();
      }

    } else {
      //  API responded but failed
      setStepError(res?.data?.message || "Something went wrong");
    }

  } catch (e) {
    // network / server error
    setStepError("API failed. Try again.");
  } finally {
    setLoadingStep(false);
  }
};




//! api url
const stepApiConfig = {
  // 0: {
  //   url: "/api/kyc/pan",
  //   getPayload: (data) => ({
  //     pan: data.pan,
  //     dob: data.dob,
  //   }),
  // },
  0: {
    url: `${import.meta.env.VITE_URL}/kyc/profile`,
    getPayload: (data) => ({
      // The form has always shown "Full Name (as per PAN)" and this line has always been
      // commented out, so the typed name was thrown away and BSE received the signup
      // username instead — "Minhal128" came back as errcode alpha_special, and no amount
      // of editing the form could change it.
      name: data.name,
      pan_number: data.pan,
      // SRS §3 — carried only when the PAN is locked; the server ignores it otherwise.
      pan_change_reason: data.panChangeReason,
      aadhaar_number: data.aadhar,
      dob: data.dob,
      gender: data.gender,
      occupation: data.occupation,
      marital_status: data.mStatus?.toLowerCase(),
      fName: data.fName,
      address_line1: data.addrss1,
      address_line2: data.addrss2,
      income: Number(data.income),
      city: data.city,
      state: data.state,
      pincode: data.pin,
    }),
  },
  1: {
     url: `${import.meta.env.VITE_URL}/kyc/bank`,
    getPayload: (data) => ({
      bank_name: data.bankName,
      account_holder_name: data.name,
      account_number: data.accountNo,
      ifsc_code: data.ifsc,
    }),
  },
  // 2 (Docs) has no step API on purpose. Each file is uploaded as soon as it is picked,
  // by uploadDocument() as multipart. This entry used to POST /kyc/document with type
  // "aadhaar" and a file read from `kycData.document` — a key that does not exist (the
  // real ones are documentA/documentP), so Continue sent a null file. It was unreachable
  // while both uploads were mandatory (the step auto-advanced); now that they are
  // optional, Continue is the normal path and must not fire that request.
  3: {
     url: `${import.meta.env.VITE_URL}/kyc/nominee`,
    getPayload: (data) => ({
      name: data.nomineeName,
      relation: data.nomineeRelation,
      percentage: data.nomineePercentage,
    }),
  },
  4: {
     url: `${import.meta.env.VITE_URL}/kyc/document`,
    getPayload: (data) => ({
      type: "video",
      file: data.video,
    }),
  },
};

const callStepApi = async (step, data) => {
  const config = stepApiConfig[step];
  // handlePrimaryAction reads `res?.status`, and a bare `true` has none — a step with no
  // API of its own (Docs) would have been reported as "Something went wrong".
  if (!config) return { status: true };

  const payload = config.getPayload(data);

  const res = await postApiWithToken(config.url, payload);

  if (res?.status === 200 || res?.status === true) {
    toastSuccess(res?.data?.message);
  }

  return res;
};

//! For document only
const uploadDocument = async (type, file, meta = {}) => {
  try {
    // Audit #43 — the request itself lives in uploadKycDocument, shared with Profile →
    // Documents; it rejects with the server's reason (a one-sided Aadhaar, a locked document).
    const data = await uploadKycDocument(type, file, meta);

    toastSuccess(data?.message);

    // mark individual doc uploaded
    setDocUploaded((prev) => ({
      ...prev,
      [type]: true,
    }));

    return data;
  } catch (err) {
    toastError(err?.message)
    console.error(err);
    return null;
  }
};

useEffect(() => {
  //  replace 3 with your actual Docs step index
  if ((step === 2 && docUploaded.pan && docUploaded.aadhaar) || (step === 4 && docUploaded.selfie)) {
    
    //  mark step green
    setCompletedSteps((prev) => ({
      ...prev,
      [step]: true,
    }));

    //  move next
    setStep((prev) => prev + 1);
  }
}, [docUploaded, step]);

//! to fetch first name and last name
const getNameParts = (fullName = "") => {
  const parts = fullName.trim().split(" ").filter(Boolean);

  return {
    first_name: parts[0] || "",
    last_name: parts.slice(1).join(" ") || "", // handles middle names too
  };
};

  //  FINAL SUBMIT
  const submitKYC = async () => {
    // The real submission is the BSE add_ucc effect below: it posts the UCC, reads BSE's
    // ucc_status, and lets Laravel write kyc_status. This used to be a 2-second setTimeout
    // and a console.log, so the investor saw a "submitted" state that had asked BSE nothing.
    // Landing on the review step is what actually starts the BSE call.
    setStep(4);
  };

  //! Generate Client Code
  const generateClientCode = (name = "") => {

    const prefix = name.replace(/\s+/g, "").toUpperCase().slice(0, 3) || "USR"
    const timeStamp = Date.now().toString().slice(-4)
    const random = Math.floor(100 + Math.random() * 900);
    return `${prefix}${timeStamp}${random}`
  }


useEffect(() => {
  if (step !== 4) return; // only run on step 5

    //! To send kyc step
  const sendStep = async () => {
    const url = `${import.meta.env.VITE_URL}/kyc/steps`
    try {
      const res = await postApiWithToken(url, {step})
      if(res?.status === 200 || res?.status === true){
        toastSuccess("Step send successfully")
        console.log("Step", step);
        
      }
    } catch (error) {
      toastError(error?.message)
    }
  }

  sendStep()

}, [step]);

useEffect(() => {
  if (step !== 4 || !userData) return;
  // ponytail: UCC ek hi dafa banni chahiye. Ye effect `userData` par dobara chalta hai
  // (react-query har refetch par naya object deta hai) aur har run BSE par ek aur UCC
  // bhej deta tha — usi PAN par teen ban chuki hain (USRWC003/004/005) aur har baar
  // verification zero par reset ho jati thi, is liye transaction_ready kabhi TRUE nahi
  // hui. Pehle se UCC hai to haath mat lagao; warna is session mein sirf ek koshish.
  if (userData?.kyc?.ucc_code) {
    setIsUccCreated(true);
    return;
  }

  // The review step is reached by `await refetch()` then `setStep(4)`, and React can render
  // the new step BEFORE the refetched record lands. This effect then ran against the copy
  // loaded when the page opened — which has no bank account, because the bank was saved in
  // this same session — and refused with "Add your bank account" over a step whose tick was
  // already green. That is what QA hit.
  //
  // So: if the investor has completed the bank step but THIS copy of the record does not
  // show it yet, that is a stale read, not a missing account. Wait for the next one rather
  // than spending the single UCC attempt on it. `kyc_steps` is the server's own count, so
  // it cannot disagree with itself the way two client-side copies can.
  const bankStepDone = Number(userData?.kyc_steps ?? 0) >= 1;
  const bankLoaded = Boolean(userData?.bank_accounts?.[0]?.account_number);
  if (bankStepDone && !bankLoaded) return;

  if (uccRequested.current) return;
  uccRequested.current = true;

  const createUCC = async () => {

    const generate10Digit = () =>
      Math.floor(10000000 + Math.random() * 90000000);

    const dp_id = userData?.kyc?.dp_id || generate10Digit();
    const client_id = userData?.kyc?.client_id || generate10Digit();

    
    try {

      const addressLine1 = userData?.profile?.address_line1 || "";
      const pincode = userData?.profile?.pincode || "";

      // These two used to `return` after a toast alone, leaving isUccCreated false — so the
      // review step span its "submitting" spinner forever with no error and no way out.
      // Fail the same way a BSE rejection does, so the Edit button appears.
      const stop = (field, message, fix) => {
        setUccErrors([{ field, message, fix }]);
        setUccError(message);
        toastError(message);
        setIsUccCreated(true);
        uccRequested.current = false;
      };

      // T1.5 — Validate address line1 minimum 8 chars before hitting BSE
      if (addressLine1.trim().length < 8) {
        stop(
          "address.line1",
          "Address line 1 must be at least 8 characters.",
          'Enter a more detailed address (e.g. "Flat 12, Green Park Society")'
        );
        return;
      }

      // T1.6 — Shape only. Whether the pincode actually exists is BSE's call (msgid 560),
      // and it checks against the real postal database — this cannot.
      const PINCODE_REGEX = /^[1-9][0-9]{5}$/;
      if (!PINCODE_REGEX.test(pincode)) {
        stop(
          "address.pincode",
          "Enter a valid 6-digit India pincode.",
          "Six digits, not starting with 0 (e.g. 700091)"
        );
        return;
      }

      // BSE takes only letters, spaces, "." and "'" in the holder name (alpha_special).
      // The signup username lands here when the KYC form's name was never saved, so a
      // handle like "Minhal128" reaches BSE and the whole registration fails.
      const holderName = String(userData?.name || "").trim();
      if (!/^[A-Za-z][A-Za-z .']*$/.test(holderName)) {
        stop(
          "person.first_name",
          "Name may contain only letters, spaces, '.' and \"'\"",
          "Enter your name exactly as printed on your PAN card — no digits"
        );
        return;
      }

      // PAN is optional on the FORM — the investor can fill in a profile and come back —
      // but a UCC cannot exist without one, and Node's add_ucc used to substitute a literal
      // "NYTPA0008A" when it was missing (the same class of bug as the bank fallback
      // below: a stranger's identifier registered at BSE against a real investor). Ask for
      // it here, with a way back to the step that holds it.
      const pan = String(userData?.profile?.pan_number || "").trim().toUpperCase();
      if (!PAN_REGEX.test(pan)) {
        stop(
          "person.pan",
          "PAN is required to register your account with the exchange.",
          "Go back to Personal details and enter your 10-character PAN (e.g. ABCDE1234F)"
        );
        return;
      }
      if (!readPan(pan).isIndividual) {
        stop(
          "person.pan",
          "Only an individual PAN can open this account.",
          "The 4th letter of your PAN must be P — company, HUF and trust PANs are not eligible"
        );
        return;
      }

      // The Bank step writes this, so it is normally present. When it is not, the payload
      // used to fall back to a literal "123456789012" — a made-up account number registered
      // at BSE against a real investor, which redemptions would later pay into. Refuse
      // instead and send them back to the step that fixes it.
      const bankAccount = userData?.bank_accounts?.[0];
      if (!bankAccount?.account_number || !bankAccount?.ifsc_code) {
        stop(
          "bank.account_number",
          "Add your bank account before we register your UCC with the exchange.",
          "Account number and IFSC are both required"
        );
        return;
      }

      const payload = {
        client_code: generateClientCode(userData?.name),
        first_name: userData?.name,
        middle_name: "",
        last_name: "",
        dob: userData?.profile?.dob,
        email: email,
        pan,
        dp_id: String(dp_id),
        client_id: String(client_id),
        place_of_birth: userData?.profile?.city || "India",

        address: {
          line1: addressLine1,
          line2: userData?.profile?.address_line2,
          line3: userData?.profile?.state,
          pincode: pincode,
        },

        bank: {
          ifsc: bankAccount.ifsc_code,
          acc_no: bankAccount.account_number,
          acc_type: bankAccount.account_type || "SB",
        },
      };

      const uccUrl = nodeUrl(import.meta.env.VITE_ADD_UCC || "/v2/add_ucc");
      // ponytail: bearer lazmi hai — Node ka requireInvestor bina token 401 deta hai. Pehle
      // yahan bare axios tha, is liye BSE step UI se kabhi chala hi nahi. silent: neeche ka
      // catch khud BSE ki field-wise galtiyan toast karta hai.
      const res = await postApiWithToken(uccUrl, payload, { silent: true, throwOnError: true });

      if (res?.data?.client_code || res?.status === "success") {
        setIsUccCreated(true);
        setUccError("");
        const clientCode = res?.data?.client_code || payload.client_code;
        // The server now reads BSE's verdict for the UCC it just created and returns it as
        // `kyc`, so the page no longer depends on Laravel's separate bse-status sync
        // answering — when that failed, the investor was stranded on "awaiting BSE
        // verification" with nothing to click. Laravel still syncs and stores behind this.
        const immediate = verdictFromAddUcc(res?.data);
        if (immediate) setBseVerdict(immediate);
        // ponytail: 2-minute UCC status poll hata diya — verdict Laravel ke bse-status sync se
        // aata hai, aur pending par "Check again" hai. Poll sirf pending path ko 2 minute rokta tha.
        // Laravel asks BSE (via Node) and writes kyc_status itself — the browser never decides.
        pendingUcc.current = { ucc: clientCode, dp_id, client_id };
        const synced = await sendUcc(clientCode, dp_id, client_id);
        if (isKycVerified(synced?.kyc_status)) {
          // No mandate is registered here. A mandate is a payment authorisation; it belongs
          // to SIP setup with the investor's own VPA, not to an automatic KYC side effect.
          // The fixture that used to do it is deleted — see the note further down this file.
          toastSuccess("KYC verified. You are all set.");
          finishKyc();
        }
      }
    } catch (error) {
      // BSE reports the same problem once per address block, so the screen used to read
      // "Invalid pincode …; Invalid pincode …". One line per distinct field.
      const seen = new Set();
      const bseErrors = (error.response?.data?.errors || []).filter((e) => {
        const key = `${e?.field}|${e?.message}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      if (bseErrors.length) {
        bseErrors.forEach((e) => toastError(e.message));
      } else {
        toastError(error.response?.data?.error || error.message || "UCC registration failed");
      }
      console.error("UCC Error:", error.response?.data || error.message);
      // Spinner sirf tab tak jab tak request chal rahi hai. Fail par error + retry.
      setUccErrors(bseErrors);
      setUccError(
        bseErrors.map((e) => e.message).join("; ") ||
          error.response?.data?.error ||
          error.message ||
          "Could not register your UCC with the exchange."
      );
      setIsUccCreated(true);
    }
  };

  createUCC();
}, [step, userData, retryTick]);

/**
 * Which step owns a field BSE complained about, so the investor can go and change it.
 * Without this the only buttons on a failure were "Try again" — which resends the exact
 * same data and fails identically — and "Continue to dashboard", so a wrong pincode was a
 * dead end and KYC could never complete.
 */
const FIELD_STEP = [
  // BSE says "person.first_name", not "personal" — without this it only reached step 0 by
  // falling through to the default, which would have been wrong for any other field.
  [/^(address|profile|person|personal|holder)\b/i, 0, "Personal details"],
  [/^bank/i, 1, "Bank details"],
  [/^(doc|document|proof)/i, 2, "Documents"],
  [/^nominee/i, 3, "Nominee"],
];
const stepForField = (field = "") =>
  FIELD_STEP.find(([re]) => re.test(String(field))) || [null, 0, "Personal details"];

// "Try again" — UCC banane ki koshish dobara. Ref reset kiye bina effect skip kar deta hai.
const retryUcc = async () => {
  uccRequested.current = false;
  setUccError("");
  setUccErrors([]);
  setIsUccCreated(false);
  setBseVerdict(null);
  // Retrying with the same cached profile would send the same rejected values again.
  await refetch();
  setRetryTick((n) => n + 1);
};


// The mandateCreation() fixture that used to sit here has been DELETED, not just
// unhooked. It built a BSE UPI-AutoPay registration out of hardcoded values: EUIN
// "E234123" and ARN-873456 (neither of which belongs to this distributor), a stranger's
// VPA, a bank account number fallback of 123456789012, and a flat ₹15,000. It was already
// unreachable, but the strings still shipped in the bundle, and dead payload builders get
// re-enabled. The real mandate path is buildMandatePayload() in utils/nodeApi.js, which
// reads the investor's own bank details; the distributor block is now built server-side
// by Backend/src/mf/euin.js and can no longer be set from the browser at all.

  // Laravel stores the UCC, asks BSE for the verdict and answers { kyc_status, bse }.
  /**
   * "Could not reach BSE" means we learned nothing, so it must never replace something we
   * already learned.
   *
   * This is what made the screen flip: add_ucc came back verified and rendered as such,
   * then sendUcc (the Laravel storage call) and the automatic bse-status check each wrote
   * BSE_UNREACHABLE over it — the investor watched "KYC verified" turn back into "awaiting
   * BSE verification" a second later. A real verdict from BSE still overwrites freely;
   * only the no-information cases are guarded.
   */
  const keepVerified = (fallback) =>
    setBseVerdict((prev) => (isKycVerified(prev?.kyc_status) ? prev : fallback));

  const sendUcc = async (ucc, dp_id, client_id) => {
  const url= `${import.meta.env.VITE_URL}/kyc/ucc_add`
  setCheckingBse(true);
  try {

    const res = await postApiWithToken(url,  {
      "ucc_code": ucc,
      dp_id,
      client_id
    },)



    if(res?.status === 200 || res?.status === true){
      pendingUcc.current = null; // Laravel ke paas UCC hai — ab bse-status kaafi hai
      toastSuccess(res?.data?.message)
      // This is the storage call, not a verdict source. It runs immediately after add_ucc
      // set a verified verdict, so an unguarded write here is what the investor saw as
      // "KYC verified" turning back into "awaiting BSE verification" a moment later.
      const next = verdictFrom(res);
      if (next.error) keepVerified(next);
      else setBseVerdict(next);
    } else {
      keepVerified(BSE_UNREACHABLE);
    }
    return res;

  } catch (error) {
    console.log(error?.message);
    keepVerified(BSE_UNREACHABLE);

  } finally {
    setCheckingBse(false);
  }
}

useEffect(() => {
// sendUcc()
},[])

// Signup journey ends here. This used to drop the redux session and hand over to /login, so
// an investor who had just verified an OTP and filled in their whole KYC was asked to sign
// in again — SRS §2 says verifying the OTP logs you in, with no second login. The session
// from /verify-otp is kept and the investor lands on the dashboard; clearing pin_expiry
// still makes the PIN screen the first thing they meet, which is where the PIN gets set.
const finishKyc = () => {
  localStorage.removeItem("pin_expiry");
  navigate("/", { replace: true });
};

// "Check again": Laravel re-asks BSE (via Node) and rewrites kyc_status itself.
const checkBseStatus = async () => {
  // UCC ban chuki hai par Laravel tak nahi pahunchi: bse-status 422 dega, is liye
  // pehle ucc_add dobara — warna UCC orphan reh jati hai aur reload duplicate banata hai.
  if (pendingUcc.current) {
    const { ucc, dp_id, client_id } = pendingUcc.current;
    const retried = await sendUcc(ucc, dp_id, client_id);
    if (isKycVerified(retried?.kyc_status)) {
      // Same reason as the other call site: no auto-mandate off a hardcoded fixture.
      toastSuccess("KYC verified. You are all set.");
      finishKyc();
    }
    return;
  }
  setCheckingBse(true);
  try {
    const res = await getApiWithToken(`${import.meta.env.VITE_URL}/kyc/bse-status`);
    const body = res?.data;
    if (!(body?.status === 200 || body?.status === true)) {
      keepVerified(BSE_UNREACHABLE);
      return;
    }
    // `bse: null` in the body means Laravel could not reach BSE, so verdictFrom() carries
    // no new information either — only its `error`. Guard both the same way.
    const next = verdictFrom(body);
    if (next.error) keepVerified(next);
    else setBseVerdict(next);
    if (isKycVerified(body.kyc_status)) {
      toastSuccess("KYC verified. You are all set.");
      finishKyc();
    }
  } finally {
    setCheckingBse(false);
  }
};

// Existing UCC on the Review step: ask BSE once on load; the button repeats it.
useEffect(() => {
  if (step !== 4 || !userData?.kyc?.ucc_code || bseChecked.current) return;
  // add_ucc already came back verified — there is nothing to ask, and asking is exactly
  // what used to undo it.
  if (isKycVerified(bseVerdict?.kyc_status)) return;
  bseChecked.current = true;
  if (isKycVerified(userData.kyc.kyc_status)) {
    setBseVerdict(VERIFIED_VERDICT);
    return;
  }
  checkBseStatus();
}, [step, userData, bseVerdict]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#020617] flex flex-col items-center px-4 py-4">
      {/* TOP INFO */}
      <div className="max-w-5xl w-full mb-5 text-center">
        <h1 className="text-2xl md:text-3xl font-semibold text-blue-950 dark:text-white">
          Complete your KYC
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
          One-time secure verification to start investing
        </p>
      </div>

      {/* MAIN CARD */}
      <div className="w-full max-w-5xl flex-1 grid grid-cols-1 md:grid-cols-3 bg-white dark:bg-[#0f172a] rounded-2xl shadow-xl overflow-hidden">
        {/* LEFT PANEL */}
        <div className="hidden md:flex flex-col col-span-1 justify-between p-6 bg-gradient-to-br from-blue-950 to-indigo-900 text-white no-glass">
          <div>
            <h2 className="text-xl font-semibold mb-2">Why KYC?</h2>
            <p className="text-sm text-blue-100">
              Required by SEBI to keep your investments safe.
            </p>
          </div>

          <div className="space-y-4 mt-6">
            {steps.map((s, i) => (
              <div key={s} className="flex items-center gap-3">
                <div
                  // className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                  //   i <= step ? "bg-white dark:bg-[var(--card-bg)] text-blue-950 dark:text-[var(--text-primary)]" : "bg-white/30"
                  // }`}
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
  completedSteps[i]
    ? "bg-green-500 text-white"
    : i === step
    ? "bg-white dark:bg-[var(--card-bg)] text-blue-950 dark:text-[var(--text-primary)]"
    : "bg-white/30"
}`}
                >
                  {/* {i < step ? "✓" : i + 1} */}
                  {completedSteps[i] ? <Check size={16} aria-hidden="true" /> : i + 1}
                </div>
                <span
                  className={`text-sm ${
                    i === step ? "font-medium" : "opacity-70"
                  }`}
                >
                  {s}
                </span>
              </div>
            ))}
          </div>

          <div className="text-xs text-blue-200 space-y-2 mt-2">
            <p className="flex items-center gap-2">
              <ShieldCheck size={14} /> SEBI compliant
            </p>
            <p className="flex items-center gap-2">
              <Lock size={14} /> Bank-grade encryption
            </p>
          </div>
        </div>

        {/* RIGHT PANEL */}
        <div className="p-5 md:p-6 col-span-2">
          {/* Mobile step bar */}
          <div className="flex md:hidden mb-4">
            {steps.map((_, i) => (
              <div
                key={i}
                className={`h-1 flex-1 mx-0.5 rounded ${
                  i <= step ? "bg-blue-900" : "bg-gray-200 dark:bg-white/10"
                }`}
              />
            ))}
          </div>

          {/* ponytail: Review AnimatePresence ke bahar hai. `mode="wait"` naya step tab tak
              mount nahi karta jab tak purane ka exit poora na ho, aur is screen par UCC ka
              jawab usi waqt state badalta hai — exit beech mein ruk jata tha aur panel
              khali reh jata tha. Ye aakhri screen hai, isay animation par depend nahi karna. */}
          {step === 4 ? (
            <ReviewStep
              isUccCreated={isUccCreated}
              verdict={bseVerdict}
              checking={checkingBse}
              onCheck={checkBseStatus}
              onFinish={finishKyc}
              error={uccError}
              errors={uccErrors}
              onRetry={retryUcc}
              // Send them to the step that owns the field BSE rejected, with the failure
              // cleared so the form is editable again rather than sitting behind an error.
              onEdit={(target) => {
                uccRequested.current = false;
                setUccError("");
                setUccErrors([]);
                setIsUccCreated(false);
                setStep(target);
              }}
              stepForField={stepForField}
            />
          ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              {/* {step === 0 && <PANStep data={kycData} onChange={update} />} */}
              {step === 0 && <PersonalStep data={kycData} onChange={update} errors={fieldErrors} panLookupBusy={panLookupBusy} panLocked={panLocked} panChange={panChange} />}
              {step === 1 && <BankStep data={kycData} onChange={update} errors={fieldErrors} customBank={customBank} setCustomBank={setCustomBank} setKycData={setKycData} />}
              {/* QA 7.3 — the Wealthcrop team marks an account verified in the admin panel after
                  checking a cancelled cheque or statement; saving changes here sends it back to pending. */}
              {step === 1 && editBank && userData?.bank_accounts?.[0] && (
                <p className="mt-4 text-sm text-slate-600 dark:text-[var(--text-secondary)]" role="status">
                  {Number(userData.bank_accounts[0].is_verified) ? (
                    <span className="font-medium text-emerald-700 dark:text-emerald-400"><Check className="inline-block align-[-0.15em]" size="1em" aria-hidden="true" /> Verified by Wealthcrop</span>
                  ) : (
                    <><span className="font-medium text-amber-700 dark:text-amber-400">Verification pending</span> — our team will confirm this account. Changing these details resets verification.</>
                  )}
                </p>
              )}
              {step === 1 && editBank && userData?.bank_accounts?.[0] && (
                <button type="button" disabled={loadingStep} onClick={removeBank} className="mt-4 text-sm text-red-600 dark:text-red-400 disabled:opacity-40">
                  Remove bank account
                </button>
              )}
              {step === 2 && <DocsStep data={kycData} onChange={update} errors={fieldErrors} uploadDocument={uploadDocument} />}
              {step === 3 && <NomineeStep data={kycData} onChange={update} errors={fieldErrors} />}
            </motion.div>
          </AnimatePresence>
          )}

       {/* FOOTER */}
{step < 4 && (
  <div className="mt-6">
    {stepError && (
      <p className="mb-3 text-sm text-red-600 dark:text-red-500">
        {stepError}
      </p>
    )}

    <div className="flex justify-between">
      <div className="flex gap-2">
      <button
        disabled={step === 0 || step <= userStep}
        onClick={() => {
          setStepError("");
          setStep(step - 1);
        }}
        className="
          text-sm px-4 py-2 rounded-lg
          border border-gray-300 dark:border-white/10
          text-gray-700 dark:text-gray-300
          bg-white dark:bg-transparent
          hover:bg-gray-100 dark:hover:bg-white/5
          disabled:opacity-40 disabled:cursor-not-allowed
          transition
        "
      >
        Back
      </button>
      {/* ponytail: tester shortcut — literal import.meta.env.DEV so Vite folds it to false in
          production; VITE_KYC_DEMO_FILL=1 switches it on for a staging build. Current step only. */}
      {(import.meta.env.DEV || import.meta.env.VITE_KYC_DEMO_FILL === "1") && KYC_DEMO[step] && (
        <button
          type="button"
          onClick={() => {
            setKycData((prev) => ({ ...prev, ...KYC_DEMO[step] }));
            setFieldErrors({});
            setStepError("");
          }}
          className="text-sm px-4 py-2 rounded-lg border border-dashed border-amber-400 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition"
        >
          Fill demo data
        </button>
      )}
      </div>

      {step < 4 ? (
        // <button
        //   onClick={handlePrimaryAction}
        //   className="text-sm px-5 py-2 rounded-lg bg-blue-950 text-white hover:bg-blue-900"
        // >
        //   Continue
        // </button>
        <button
  onClick={handlePrimaryAction}
  disabled={loadingStep || step === 4}
  className={`
  text-sm px-5 py-2 rounded-lg
  bg-blue-950 text-white
  hover:bg-blue-900
  disabled:bg-gray-400
  disabled:cursor-not-allowed
`}
>
  {loadingStep ? "Saving..." : editBank && step === 1 ? "Save bank account" : "Continue"}
</button>
      ) : (
        <button
          onClick={handlePrimaryAction}
          disabled={loadingStep}
          className="text-sm px-5 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700"
        >
          {loadingStep ? "Submitting..." : "Submit KYC"}
        </button>
      )}
    </div>
  </div>
)}

        </div>
      </div>
    </div>
  );
}

/* ---------------- COMPONENTS ---------------- */
// ponytail: "required" wahi hai jo kycStepSchemas sach me rokta hai — label aur
// validation ek hi list se chalein, warna dono alag-alag jhoot bolne lagte hain.
function FieldLabel({ label, required, htmlFor }) {
  return (
    <label htmlFor={htmlFor} className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
      {label}{" "}
      {required ? (
        <span className="text-red-500" aria-hidden="true">*</span>
      ) : (
        <span className="font-normal text-gray-400 dark:text-gray-500">(optional)</span>
      )}
    </label>
  );
}

// ponytail: format browser ko sambhalne do — type="date" picker deta hai aur
// "202222222" jaisa kachra type hi nahi hone deta. digitsOnly/upper sirf wahan
// jahan native type kaafi nahi (PAN, IFSC, Aadhaar).
function Field({
  label, value, onChange, placeholder, required, error, hint,
  type = "text", maxLength, inputMode, digitsOnly, upper, ...rest
}) {
  const id = `kyc-${label.replace(/\W+/g, "-").toLowerCase()}`;
  const handle = (raw) => {
    let v = raw;
    if (digitsOnly) v = v.replace(/\D/g, "");
    if (upper) v = v.toUpperCase();
    if (maxLength) v = v.slice(0, maxLength);
    onChange(v);
  };
  return (
    <div>
      <FieldLabel label={label} required={required} htmlFor={id} />
      <input
        id={id}
        type={type}
        value={value ?? ""}
        onChange={(e) => handle(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        inputMode={inputMode}
        aria-required={Boolean(required)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-err` : undefined}
        {...rest}
        className={`
    w-full px-3 py-2 rounded-lg border
    bg-white dark:bg-[#0b1220]
    text-sm text-gray-900 dark:text-white
    placeholder-gray-400 dark:placeholder-gray-500
    outline-none focus:ring-1
    ${error
      ? "border-red-500 focus:ring-red-500"
      : "border-gray-300 dark:border-white/10 focus:ring-blue-800"}
  `}
      />
      <FieldError id={`${id}-err`} message={error} />
      {/* A hint is guidance, not a failure — it never blocks Continue, and an actual
          validation error takes the space instead. */}
      {!error && hint && (
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{hint}</p>
      )}
    </div>
  );
}

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
      {message}
    </p>
  );
}

function FieldSelect({label, value, onChange, options, required, error}) {
  const id = `kyc-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div>
      <FieldLabel label={label} required={required} htmlFor={id} />

      <select 
      id={id}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      aria-required={Boolean(required)}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-err` : undefined}
      className={`w-full px-3 py-2 rounded-lg border bg-white dark:bg-[#0b1220]
      text-sm text-gray-900 dark:text-white outline-none focus:ring-1
      ${error ? "border-red-500 focus:ring-red-500" : "border-gray-300 dark:border-white/10 focus:ring-blue-800"}`}
      >
        <option value="" disabled>Select {label}</option>
        {
          options.map((opt) => {
            const { value: v, label: l } =
              typeof opt === "string" ? { value: opt, label: opt.toUpperCase() } : opt;
            return <option key={v} value={v}>{l}</option>;
          })
        }
      </select>
      <FieldError id={`${id}-err`} message={error} />
    </div>
  )
}


export const BankSelect = ({
  label = "Bank Name",
  options = [],
  value,
  onChange,
  required,
}) => {
  const customStyles = {
    control: (provided, state) => ({
      ...provided,
      minHeight: "42px",
      borderRadius: "8px",
      border: "1px solid #d1d5db",
      backgroundColor: "#ffffff",
      boxShadow: state.isFocused
        ? "0 0 0 1px #1e40af"
        : "none",
      outline: "none",
      fontSize: "14px",
      cursor: "pointer",

      "&:hover": {
        border: "1px solid #d1d5db",
      },
    }),

    valueContainer: (provided) => ({
      ...provided,
      padding: "0 12px",
    }),

    placeholder: (provided) => ({
      ...provided,
      color: "#9ca3af",
      fontSize: "14px",
    }),

    singleValue: (provided) => ({
      ...provided,
      color: "#111827",
      fontSize: "14px",
    }),

    menu: (provided) => ({
      ...provided,
      borderRadius: "10px",
      overflow: "hidden",
      marginTop: "4px",
      border: "1px solid #e5e7eb",
      boxShadow: "0 4px 14px rgba(0,0,0,0.08)",
      zIndex: 9999,
    }),

    menuList: (provided) => ({
      ...provided,
      maxHeight: "220px",
      padding: "4px",
      backgroundColor: "#ffffff",
    }),

    option: (provided, state) => ({
      ...provided,
      backgroundColor: state.isSelected
        ? "#1e40af"
        : state.isFocused
        ? "#eff6ff"
        : "#ffffff",

      color: state.isSelected ? "#ffffff" : "#111827",
      padding: "10px 12px",
      borderRadius: "6px",
      cursor: "pointer",
      fontSize: "14px",
    }),

    indicatorSeparator: () => ({
      display: "none",
    }),

    dropdownIndicator: (provided) => ({
      ...provided,
      color: "#6b7280",

      "&:hover": {
        color: "#111827",
      },
    }),
  };

  return (
    <div>
      <FieldLabel label={label} required={required} />

      <Select
        options={options.map((bank) => ({
          value: bank.name,
          label: bank.name.toUpperCase(),
        }))}
        value={
          value
            ? {
                value,
                label: value.toUpperCase(),
              }
            : null
        }
        onChange={(selected) => onChange(selected?.value)}
        placeholder={`Select ${label}`}
        styles={customStyles}
        isSearchable
      />
    </div>
  );
};

function PANStep({ data, onChange }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold dark:text-white">
        PAN Verification
      </h2>
      <Field
        label="PAN Number"
        required
        value={data.pan}
        onChange={(v) => onChange("pan", v.toUpperCase())}
        placeholder="ABCDE1234F"
      />
      <Field
        label="Date of Birth"
        required
        value={data.dob}
        onChange={(v) => onChange("dob", v)}
        placeholder="DD/MM/YYYY"
      />
    </div>
  );
}

function NomineeStep({ data, onChange, errors = {} }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold dark:text-white">
        Add Nominee
      </h2>
      <Field
        label="Nominee Name"
          required
        value={data.nomineeName}
          error={errors.nomineeName}
        onChange={(v) => onChange("nomineeName", v.toUpperCase())}
        placeholder="Nominee Name"
      />
      <Field
        label="Relation with Nominee"
          required
        value={data.nomineeRelation}
          error={errors.nomineeRelation}
        onChange={(v) => onChange("nomineeRelation", v)}
        placeholder="Relation with nominee"
      />
      <Field
        label="Percentage you want to give"
          required
        value={data.nomineePercentage}
          error={errors.nomineePercentage}
          digitsOnly
          maxLength={3}
          inputMode="numeric"
        onChange={(v) => onChange("nomineePercentage", v)}
        placeholder="50%"
      />
    </div>
  );
}

function PersonalStep({ data, onChange, errors = {}, panLookupBusy, panLocked, panChange }) {
  const pan = readPan(data.pan);
  const nameWarning = panNameMismatch(data.pan, data.name);
  const panPending = panChange?.state === "pending";
  return (
    <div className="space-y-3 p-1">
      {/* SRS §3 — say why the field is locked and where the change went, rather than
          letting an edit look accepted and silently not apply. */}
      {panLocked && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          {panPending ? (
            <>Your PAN is verified. A change to <b>{panChange.requested_pan}</b> is waiting for our
            team to approve — your current PAN stays active until then.</>
          ) : panChange?.state === "rejected" ? (
            <>Your PAN is verified and cannot be edited here. Your last change request was not
            approved{panChange.review_note ? ` — ${panChange.review_note}` : ""}. Contact support to try again.</>
          ) : (
            <>Your PAN is verified, so it cannot be edited directly. Enter a new one and add a
            reason — it will be sent to our team for approval.</>
          )}
        </div>
      )}
      <h2 className="text-lg font-semibold dark:text-white">
        Personal Details
      </h2>
      <p className="text-xs text-gray-500 dark:text-gray-400">
        Enter your PAN and pincode first — we fill in whatever we can from them.
        Aadhaar is optional. PAN you can leave for now and come back to, but KYC cannot be
        submitted without it: the exchange will not open an account against a missing PAN.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-3">
        <Field
          label="Full Name"
          required
          value={data.name}
          error={errors.name}
          hint={nameWarning}
          onChange={(v) => onChange("name", v)}
          placeholder="As per PAN"
        />
         <Field
        // Labelled "(optional)" until now, which was only true of *this step* — the review
        // step refuses to submit without it, so the investor filled four more steps before
        // being told. The field still does not block Continue, because entering the PAN
        // first is what drives the autofill below; the label just stops disagreeing with
        // the rule that actually applies.
        label="PAN Number"
        required
        value={data.pan}
        error={errors.pan}
        upper
        maxLength={10}
        hint={
          panLookupBusy
            ? "Looking up your details…"
            : pan
              ? `${pan.holderType || "Unrecognised holder type"} · surname starts with "${pan.surnameInitial}"`
              : ""
        }
        onChange={(v) => onChange("pan", v.toUpperCase())}
        placeholder="ABCDE1234F"
      />
      {/* Only asked for when a change actually needs consent — an admin reviewing the
          queue has nothing to go on otherwise. */}
      {panLocked && !panPending && (
        <Field
          label="Reason for changing PAN"
          value={data.panChangeReason}
          maxLength={200}
          onChange={(v) => onChange("panChangeReason", v)}
          placeholder="e.g. corrected a typo on my original PAN"
        />
      )}
         <Field
        label="Aadhar Number"
        value={data.aadhar}
          error={errors.aadhar}
          digitsOnly
          maxLength={12}
          inputMode="numeric"
        onChange={(v) => onChange("aadhar", v.toUpperCase())}
        placeholder="9722 0589 0456"
      />
      <Field
        label="Date of Birth"
        required
        value={data.dob}
        error={errors.dob}
        type="date"
        max={new Date().toISOString().slice(0, 10)}
        onChange={(v) => onChange("dob", v)}
        placeholder="YYYY/MM/DD"
      />
        <FieldSelect
          label="Gender"
          required
          value={data.gender}
          error={errors.gender}
          onChange={(v) => onChange("gender", v)}
          options={["male", "female", "other"]}
        />
        <FieldSelect
          label="Occupation"
          required
          value={data.occupation}
          error={errors.occupation}
          onChange={(v) => onChange("occupation", v)}
          placeholder="Salaried"
          options={[  "student",
  "employed",
  "self-employed",
  "freelancer",
  "unemployed",
  "business owner",
  "government employee",
  "private sector employee",
  "homemaker",
  "retired",
  "intern",
  "other"]}
        />
        <FieldSelect
          label="Marital Status"
          value={data.mStatus}
          error={errors.mStatus}
          onChange={(v) => onChange("mStatus", v)}
          placeholder="Married"
          options={["Married", "Single"]}
        />
        <Field
          label="Father's Name"
          value={data.fName}
          error={errors.fName}
          onChange={(v) => onChange("fName", v)}
          placeholder="As per documents"
        />
        <Field
          label="Address Line 1"
          required
          value={data.addrss1}
          error={errors.addrss1}
          onChange={(v) => onChange("addrss1", v)}
          placeholder="Address Line 1"
        />
        <Field
          label="Address Line 2"
          value={data.addrss2}
          error={errors.addrss2}
          onChange={(v) => onChange("addrss2", v)}
          placeholder="Address Line 2"
        />
        {/* <Field
          label="Address Line 3"
          value={data.addrss3}
          onChange={(v) => onChange("addrss3", v)}
          placeholder="Address Line 3"
        /> */}
        <FieldSelect
          label="Income"
          required
          value={data.income}
          error={errors.income}
          onChange={(v) => onChange("income", v)}
          placeholder="₹5–10 L"
          options={[
            { value: "10000", label: "Below ₹10,000" },
            { value: "25000", label: "₹10,000 – ₹25,000" },
            { value: "50000", label: "₹25,000 – ₹50,000" },
            { value: "100000", label: "₹50,000 – ₹1,00,000" },
            { value: "200000", label: "₹1,00,000 – ₹2,00,000" },
            { value: "500000", label: "₹2,00,000 – ₹5,00,000" },
            { value: "1000000", label: "Above ₹5,00,000" },
          ]}
        />
        {/* Pin first: it fills City and State in for the investor, so asking for it after
            them made the whole thing read backwards — you type a city, then a pincode
            overwrites it. */}
        <Field
          label="Pin"
          required
          value={data.pin}
          error={errors.pin}
          digitsOnly
          maxLength={6}
          inputMode="numeric"
          hint="City and state fill in from this"
          onChange={(v) => onChange("pin", v)}
          placeholder="123654"
        />
        <Field
          label="City"
          required
          value={data.city}
          error={errors.city}
          onChange={(v) => onChange("city", v)}
          placeholder="Mumbai"
        />
        <Field
          label="State"
          value={data.state}
          error={errors.state}
          onChange={(v) => onChange("state", v)}
          placeholder="West Bengal"
        />
      </div>
    </div>
  );
}

function BankStep({ data, onChange, errors = {}, customBank, setCustomBank, setKycData }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold dark:text-white">Bank Details</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-3">
        <BankSelect
          label="Bank name"
          value={data.bankName}
          onChange={(value) =>
    setKycData((prev) => ({
      ...prev,
      bankName: value,
    }))
  }
          placeholder="Bank of India"
          options={banks}
        />

        {
  data.bankName === "OTHER" && (
    <div className="mt-5">
      <input
        type="text"
        placeholder="Enter Your Bank Name"
        value={customBank}
        onChange={(e) => {
          const value = e.target.value;

          setCustomBank(value);

          setKycData((prev) => ({
            ...prev,
            bankName: value,
          }));
        }}
        className="
          w-full px-3 py-2 rounded-lg
          border border-gray-300
          bg-white text-sm
          outline-none
          focus:ring-1 focus:ring-blue-800 dark:bg-[var(--card-bg)]"
      />
    </div>
  )
}

        <Field
          label="Account No"
          required
          value={data.accountNo}
          error={errors.accountNo}
            digitsOnly
            maxLength={18}
            inputMode="numeric"
          onChange={(v) => onChange("accountNo", v)}
          placeholder="XXXXXXXX"
        />
        <Field
          label="IFSC"
          required
          value={data.ifsc}
          error={errors.ifsc}
            upper
            maxLength={11}
          hint={
            bankFromIfsc(data.ifsc)
              ? `Bank set to ${bankFromIfsc(data.ifsc)}`
              : "Type the IFSC and the bank name fills in"
          }
          onChange={(v) => onChange("ifsc", v)}
          placeholder="SBIN0000"
        />
      </div>
    </div>
  );
}

function DocsStep({ data, onChange, errors = {}, uploadDocument }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold dark:text-white">Documents</h2>
      <p className="text-xs text-gray-500 dark:text-gray-400">
        Both uploads are optional — you can continue without them and add them later from your profile.
      </p>
      <label
        className="
      flex items-center justify-between gap-3 border border-dashed rounded-xl p-4 cursor-pointer border-gray-300
      dark:border-white/10 bg-gray-50 dark:bg-white/5 hove:bg-gray-100 dark:hover:bg-white/10 transition
      "
      >
        <div className="flex items-center gap-3 dark:text-white">
          <FileText size={20} />
          <div>
            <p className="text-sm font-medium ">Upload PAN <span className="font-normal text-gray-400 dark:text-gray-500">(optional)</span></p>
            {data.documentP && (
              <p className="text-xs text-green-600">{data.documentP.name}</p>
            )}
            {errors.documentP && (
              <p role="alert" className="text-xs text-red-600">{errors.documentP}</p>
            )}
          </div>
        </div>
        <Upload size={18} className="dark:text-white" />
<input
  type="file"
  className="hidden"
  onChange={async (e) => {
    const file = e.target.files[0];
    onChange("documentP", file);

    if (file) {
      await uploadDocument("pan", file);
    }
  }}
/>
      </label>
      {/* Audit #43 — this slot took one file, so an Aadhaar could be stored with its address
          side missing. Front and back now go up together; the server refuses either alone. */}
      <div className="border border-dashed rounded-xl p-4 border-gray-300 dark:border-white/10 bg-gray-50 dark:bg-white/5 space-y-3">
        <div className="flex items-center gap-3 dark:text-white">
          <FileText size={20} />
          <div>
            <p className="text-sm font-medium ">Upload Aadhaar — front and back <span className="font-normal text-gray-400 dark:text-gray-500">(optional)</span></p>
            {errors.documentA && (
              <p role="alert" className="text-xs text-red-600">{errors.documentA}</p>
            )}
          </div>
        </div>
        <AadhaarSides
          onUpload={async (front, back) => {
            const ok = await uploadDocument("aadhaar", front, { back });
            if (ok) onChange("documentA", front);
            return ok;
          }}
        />
      </div>

      {/* SRS page 3 — Secondary Identity Documents. */}
      <SecondaryIdUpload uploadDocument={uploadDocument} />
    </div>
  );
}

/**
 * SRS page 3 — "Users can upload photographs and details of secondary identity documents",
 * with a document type, a document number, and front AND back where both sides carry
 * information.
 *
 * A passport's back holds the address page and a Voter ID's back holds the address too, so
 * the second side is offered for every type except the driving licence's single card face —
 * and skipping it is allowed, because an investor who only has one side should not be stuck.
 * The exception is Aadhaar (Audit #43): its back is the address proof, so both sides are required.
 */
function SecondaryIdUpload({ uploadDocument }) {
  const [type, setType] = useState("voter_id");
  const [number, setNumber] = useState("");
  const [sides, setSides] = useState({});
  const [busy, setBusy] = useState(false);

  const TYPES = [
    ["voter_id", "Voter ID"],
    ["passport", "Passport"],
    ["driving_licence", "Driving licence"],
    ["aadhaar", "Aadhaar (second copy)"],
  ];

  const send = async (side, file) => {
    if (!file) return;
    if (!number.trim()) {
      toastError("Enter the document number first.");
      return;
    }

    setBusy(true);
    const res = await uploadDocument(type, file, { document_number: number.trim(), side });
    setBusy(false);

    if (res?.status) setSides((prev) => ({ ...prev, [side]: file.name }));
  };

  // Audit #43 — an Aadhaar is never one side: both are held and sent as a pair.
  const sendPair = (front, back) => {
    if (!number.trim()) {
      toastError("Enter the document number first.");
      return null;
    }
    return uploadDocument(type, front, { document_number: number.trim(), back });
  };

  const box =
    "flex-1 flex items-center justify-between gap-2 border border-dashed rounded-xl p-3 cursor-pointer border-gray-300 dark:border-white/10 bg-gray-50 dark:bg-white/5 hover:bg-gray-100 dark:hover:bg-white/10 transition";

  return (
    <div className="rounded-xl border border-gray-200 dark:border-white/10 p-4 space-y-3">
      <div>
        <p className="text-sm font-medium dark:text-white">
          Another identity document <span className="font-normal text-gray-400">(optional)</span>
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Voter ID, passport or driving licence — both sides where the back carries your address.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setSides({});
          }}
          aria-label="Document type"
          className="border border-gray-300 dark:border-white/10 rounded-md px-2 py-1.5 text-sm bg-white dark:bg-white/5 dark:text-white"
        >
          {TYPES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>

        <input
          value={number}
          onChange={(e) => setNumber(e.target.value.toUpperCase())}
          placeholder="Document number"
          aria-label="Document number"
          className="border border-gray-300 dark:border-white/10 rounded-md px-2 py-1.5 text-sm bg-white dark:bg-white/5 dark:text-white"
        />
      </div>

      {type === "aadhaar" ? (
        <AadhaarSides onUpload={sendPair} />
      ) : (
      <div className="flex flex-col sm:flex-row gap-2">
        {["front", "back"].map((side) => (
          <label key={side} className={box}>
            <span className="text-xs dark:text-white capitalize">
              {side} side
              {sides[side] && <span className="block text-[11px] text-green-600 truncate max-w-[160px]">{sides[side]}</span>}
            </span>
            <Upload size={16} className="dark:text-white" />
            <input
              type="file"
              className="hidden"
              disabled={busy}
              accept="image/*,.pdf"
              onChange={(e) => send(side, e.target.files[0])}
            />
          </label>
        ))}
      </div>
      )}
    </div>
  );
}

function VideoKYCStep({ data, onChange, uploadDocument }) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold dark:text-white">Video KYC</h2>
      <label
        className="flex items-center justify-between gap-3 border rounded-xl p-4 cursor-pointer dark:text-white
      border-gray-300 dark:border-white/10 bg-gray-50 dark:bg-white/5 hover:bg-gray-100 dark:hover:bg-white/10
      "
      >
        <div className="flex items-center gap-3">
          <Video size={20} />
          <div>
            <p className="text-sm font-medium">Selfie Video (5–10 sec)</p>
            {data.video && (
              <p className="text-xs text-green-600">{data.video.name}</p>
            )}
          </div>
        </div>
        <Upload size={18} />
        <input
          type="file"
          accept="video/*"
          className="hidden"
           onChange={async (e) => {
    const file = e.target.files[0];
      const MAX_SIZE = 45 * 1024 * 1024; // 5MB

    if (file.size > MAX_SIZE) {
      toastError("Video must be less than 5MB");
      return;
    }
    onChange("video", file);

    if (file) {
      await uploadDocument("selfie", file);
    }
  }}
        />

      </label>
      {data.video && (
              <p className="text-xs text-red-600">Please wait, your video is uploading...</p>
            )}
    </div>
  );
}

function ReviewStep({ isUccCreated, verdict, checking, onCheck, onFinish, error, errors = [], onRetry, onEdit, stepForField }) {
  const { heading, detail, verified, canRecheck } = reviewCopy(verdict, checking);
  // BSE names the field it rejected. Where it does, the primary action is to go and change
  // it — "Try again" resends identical data, so on a wrong pincode it can only fail again.
  const fixable = errors.filter((e) => e?.field);
  const target = fixable.length ? stepForField?.(fixable[0].field) : null;
  return (
    <>

          {error ? (
     <div className="text-center space-y-3 flex items-center flex-col justify-center min-h-80 py-6">
      <div className="bg-red-100 text-red-600 p-4 rounded-full dark:bg-red-500/15 dark:text-red-400">
        <FileText size={28} />
      </div>
      <h2 className="text-lg font-semibold dark:text-white">We could not submit your KYC</h2>

      {fixable.length ? (
        <ul className="text-sm max-w-md w-full space-y-2 text-left" role="alert">
          {fixable.map((e, i) => (
            <li key={i} className="rounded-lg border border-red-200 dark:border-red-500/25 bg-red-50 dark:bg-red-500/10 px-3 py-2">
              <p className="text-red-700 dark:text-red-300">{e.message}</p>
              {e.fix && <p className="text-xs text-red-600/80 dark:text-red-400/80 mt-0.5">{e.fix}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md" role="alert">{error}</p>
      )}

      <div className="flex flex-wrap gap-2 mt-2 justify-center">
        {target && (
          <button
            type="button"
            onClick={() => onEdit?.(target[1])}
            className="bg-blue-950 dark:bg-blue-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-blue-900 dark:hover:bg-blue-500 transition"
          >
            Edit {target[2].toLowerCase()}
          </button>
        )}
        <button
          type="button"
          onClick={onRetry}
          className={`px-5 py-2 rounded-lg text-sm font-medium transition ${
            target
              ? "border border-gray-300 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:bg-white/10 dark:hover:bg-white/5"
              : "bg-blue-950 dark:bg-blue-600 text-white hover:bg-blue-900 dark:hover:bg-blue-500"
          }`}
        >
          Try again
        </button>
        <button
          type="button"
          onClick={onFinish}
          className="px-5 py-2 rounded-lg text-sm font-medium border border-gray-300 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:bg-white/10 dark:hover:bg-white/5 transition"
        >
          Continue to dashboard
        </button>
      </div>
    </div>
          ) : !isUccCreated ? (
       <div className="flex flex-col items-center justify-center animate-pulse h-80">
  <div
    className="
      bg-blue-100 text-blue-600 p-4 rounded-full mb-4
      dark:bg-blue-500/15 dark:text-blue-400
    "
  >
    <Loader2 className="animate-spin" size={40} />
  </div>

  <h2
    className="
      text-xl md:text-2xl font-semibold mb-2
      text-blue-950
      dark:text-[var(--text-primary)]
    "
  >
    Your KYC is being submitted.
  </h2>

  <p
    className="
      text-gray-600 text-sm md:text-base text-center
      dark:text-[var(--text-secondary)]
    "
  >
    Please do not leave this page while your KYC is being submitted.
  </p>

  {/* Fake progress bar */}
  <div
    className="
      w-64 h-2 rounded-full mt-6 overflow-hidden
      bg-gray-200
      dark:bg-[var(--white-5)]
    "
  >
    <div
      className="
        h-full bg-blue-600
        dark:bg-blue-500
        animate-[progress_3s_ease-in-out_infinite]
      "
    />
  </div>

  {/* Keyframes */}
  <style>
    {`
      @keyframes progress {
        0% { width: 0%; }
        50% { width: 90%; }
        100% { width: 0%; }
      }
    `}
  </style>
</div>

      ) : (
     <div className="text-center space-y-3 flex items-center flex-col justify-center h-80">
      <CheckCircle size={36} className={`mx-auto ${verified ? "text-green-600" : "text-amber-500"}`} />
      <h2 className="text-lg font-semibold dark:text-white">{heading}</h2>
      <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md" role="status">
        {detail}
      </p>
      {verdict?.ucc_status && (
        <p className="text-xs text-gray-400 dark:text-gray-500">UCC status: {verdict.ucc_status}</p>
      )}
      <div className="flex gap-2 mt-2">
        {canRecheck && (
          <button
            type="button"
            onClick={onCheck}
            disabled={checking}
            className="px-5 py-2 rounded-lg text-sm font-medium border border-gray-300 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:bg-white/10 dark:hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            {checking ? "Checking…" : "Check again"}
          </button>
        )}
        {/* Fallback: the verified path already hands over, but an existing UCC short-circuits it. */}
        <button
          onClick={onFinish}
          className="bg-blue-950 dark:bg-blue-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-blue-900 dark:hover:bg-blue-500 transition"
        >
          Continue to dashboard
        </button>
      </div>
    </div>

      )}

  
    </>
  );
}


function KYCVerificationLoder() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] bg-gray-50 dark:bg-[var(--app-bg)] p-6">
      {loading ? (
       <div className="flex flex-col items-center justify-center animate-pulse">
  <div
    className="
      bg-blue-100 text-blue-600 p-4 rounded-full mb-4
      dark:bg-blue-500/15 dark:text-blue-400
    "
  >
    <Loader2 className="animate-spin" size={40} />
  </div>

  <h2
    className="
      text-xl md:text-2xl font-semibold mb-2
      text-blue-950
      dark:text-[var(--text-primary)]
    "
  >
    Generating Reports
  </h2>

  <p
    className="
      text-gray-600 text-sm md:text-base text-center
      dark:text-[var(--text-secondary)]
    "
  >
    Please wait while we fetch your investment insights...
  </p>

  {/* Fake progress bar */}
  <div
    className="
      w-64 h-2 rounded-full mt-6 overflow-hidden
      bg-gray-200
      dark:bg-[var(--white-5)]
    "
  >
    <div
      className="
        h-full bg-blue-600
        dark:bg-blue-500
        animate-[progress_3s_ease-in-out_infinite]
      "
    />
  </div>

  {/* Keyframes */}
  <style>
    {`
      @keyframes progress {
        0% { width: 0%; }
        50% { width: 90%; }
        100% { width: 0%; }
      }
    `}
  </style>
</div>

      ) : (
      <div className="flex flex-col items-center justify-center text-center">
  <div
    className="
      bg-blue-100 text-blue-600 p-4 rounded-full mb-4
      dark:bg-blue-500/15 dark:text-blue-400
    "
  >
    <BarChart3 size={40} />
  </div>

  <h2
    className="
      text-2xl font-semibold mb-2
      text-blue-950
      dark:text-[var(--text-primary)]
    "
  >
    No Reports Available
  </h2>

  <p
    className="
      text-gray-600 text-sm md:text-base mb-5 max-w-md
      dark:text-[var(--text-secondary)]
    "
  >
    You haven’t generated any reports yet. Once you start investing,
    detailed performance insights will appear here.
  </p>

  <button
    onClick={() => navigate("/user/stocks/explore")}
    className="
      bg-blue-600 hover:bg-blue-700 text-white
      dark:bg-blue-500 dark:hover:bg-blue-600
      px-5 py-2 rounded-lg text-sm font-medium transition
    "
  >
    Explore Investments
  </button>
</div>

      )}
    </div>
  )
}
