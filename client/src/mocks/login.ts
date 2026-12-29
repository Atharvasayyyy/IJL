/**
 * Sign In page helpers. Live mode signs in with login() from src/api; mockSignIn is used only
 * in mock mode (VITE_DATA=mock).
 */

/** Sample order shown in the left panel's "workshop snapshot" card (fictional). */
export const LOGIN_SNAPSHOT = {
  no: "JW24001",
  item: "22K Gold Ring",
  weight: "42.60 g",
  status: "On Time",
  stages: ["CAD", "CAM", "Wax", "Casting", "Factory", "Delivery"],
  /** Index of the stage in progress; earlier ones are done. */
  current: 3,
};

export { WORKSHOP_LABEL } from "./session";
export const ADMIN_CONTACT = "Rajesh Mehta (Workshop Admin)";

export interface MockSession {
  name: string;
  role: string;
}

/**
 * Pretends to sign in. Accepts any Staff ID / mobile with any password,
 * except the password "wrong", which shows the error state.
 */
export function mockSignIn(staffId: string, password: string): Promise<MockSession> {
  return new Promise((resolve, reject) =>
    setTimeout(() => {
      if (password === "wrong") reject(new Error("Check your Staff ID and Password / PIN."));
      else {
        setMockSignedIn(true);
        resolve({ name: staffId.includes("@") || /\d/.test(staffId) ? "Rajesh Mehta" : staffId, role: "Workshop Admin" });
      }
    }, 700),
  );
}

/** Mock mode: signed in for this browser tab (cleared by Sign out or closing the tab). */
const MOCK_KEY = "mockSignedIn";
export const isMockSignedIn = () => sessionStorage.getItem(MOCK_KEY) === "1";
export function setMockSignedIn(on: boolean) {
  if (on) sessionStorage.setItem(MOCK_KEY, "1");
  else sessionStorage.removeItem(MOCK_KEY);
}
