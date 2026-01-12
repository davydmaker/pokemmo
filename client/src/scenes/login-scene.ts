import { Container, Graphics, Text } from "pixi.js";
import { login, register, saveToken } from "../services/auth-service";
import { NetworkManager } from "../systems/network-manager";
import "./login-scene.css";

export class LoginScene {
  public container: Container;
  private networkManager: NetworkManager;
  private onLoginSuccessCallback: (() => void) | null = null;
  private errorText: Text | null = null;
  private usernameInput: HTMLInputElement | null = null;
  private passwordInput: HTMLInputElement | null = null;
  private emailInput: HTMLInputElement | null = null;
  private primaryButton: HTMLButtonElement | null = null;
  private toggleButton: HTMLButtonElement | null = null;
  private isRegisterMode = false;

  private static readonly AUTH_SUCCESS_DELAY = 100;
  private static readonly AUTHENTICATE_DELAY = 500;

  constructor(networkManager: NetworkManager) {
    this.networkManager = networkManager;
    this.container = new Container();
    this.container.visible = true;
    this.setupUI();
  }

  private setupUI(): void {
    this.createBackground();
    this.createTitle();
    this.createInputs();
    this.createButtons();
  }

  private createBackground(): void {
    const bg = new Graphics();
    bg.beginFill(0x2c3e50);
    bg.drawRect(0, 0, 800, 600);
    bg.endFill();
    this.container.addChild(bg);
  }

  private createTitle(): void {
    const title = new Text("PokéMMO", {
      fontSize: 48,
      fill: 0xffffff,
      fontWeight: "bold",
    });
    title.anchor.set(0.5);
    title.x = 400;
    title.y = 100;
    this.container.addChild(title);
  }

  private createInputs(): void {
    const container = document.getElementById("app");
    if (!container) return;

    const form = document.createElement("form");
    form.id = "login-form";
    form.onsubmit = (e) => {
      e.preventDefault();
      this.handleLogin();
    };

    const inputContainer = document.createElement("div");
    inputContainer.id = "login-inputs";

    this.usernameInput = this.createInput("text", "Username", "login-input");
    this.usernameInput.name = "username";
    this.emailInput = this.createInput("email", "Email", "login-input");
    this.emailInput.id = "email-input";
    this.emailInput.name = "email";
    this.passwordInput = this.createInput(
      "password",
      "Password",
      "login-input"
    );
    this.passwordInput.name = "password";

    [this.usernameInput, this.emailInput, this.passwordInput].forEach(
      (input) => {
        if (input) {
          input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              this.handleLogin();
            }
          });
        }
      }
    );

    inputContainer.appendChild(this.usernameInput);
    inputContainer.appendChild(this.emailInput);
    inputContainer.appendChild(this.passwordInput);
    form.appendChild(inputContainer);
    container.appendChild(form);
  }

  private createInput(
    type: string,
    placeholder: string,
    className: string
  ): HTMLInputElement {
    const input = document.createElement("input");
    input.type = type;
    input.placeholder = placeholder;
    input.className = className;
    return input;
  }

  private createButtons(): void {
    const container = document.getElementById("app");
    if (!container) return;

    const form = document.getElementById("login-form");
    if (!form) return;

    const buttonContainer = document.createElement("div");
    buttonContainer.id = "login-buttons";

    this.primaryButton = document.createElement("button");
    this.primaryButton.id = "primary-button";
    this.primaryButton.type = "submit";
    this.primaryButton.textContent = "Login";
    this.primaryButton.addEventListener("click", (e) => {
      e.preventDefault();
      this.handleLogin();
    });

    this.toggleButton = document.createElement("button");
    this.toggleButton.id = "toggle-button";
    this.toggleButton.type = "button";
    this.toggleButton.textContent = "No account? Register";
    this.toggleButton.addEventListener("click", () =>
      this.toggleRegisterMode()
    );

    buttonContainer.appendChild(this.primaryButton);
    buttonContainer.appendChild(this.toggleButton);
    form.appendChild(buttonContainer);
  }

  private toggleRegisterMode(): void {
    this.isRegisterMode = !this.isRegisterMode;
    this.updateUIForMode();
    this.clearError();
  }

  private updateUIForMode(): void {
    if (this.emailInput) {
      this.emailInput.classList.toggle("visible", this.isRegisterMode);
    }

    if (this.primaryButton) {
      this.primaryButton.textContent = this.isRegisterMode
        ? "Register"
        : "Login";
      this.primaryButton.classList.toggle("register-mode", this.isRegisterMode);
    }

    if (this.toggleButton) {
      this.toggleButton.textContent = this.isRegisterMode
        ? "Already have an account? Login"
        : "No account? Register";
    }
  }

  private clearError(): void {
    if (this.errorText) {
      this.container.removeChild(this.errorText);
      this.errorText = null;
    }
  }

  private async handleLogin(): Promise<void> {
    if (!this.validateInputs()) {
      return;
    }

    if (!this.usernameInput || !this.passwordInput) {
      return;
    }

    const username = this.usernameInput.value.trim();
    const password = this.passwordInput.value;

    try {
      const authResponse = await this.performAuth(username, password);
      this.handleAuthSuccess(authResponse);
    } catch (error) {
      this.showError(
        error instanceof Error ? error.message : "Error logging in"
      );
    }
  }

  private validateInputs(): boolean {
    if (!this.usernameInput || !this.passwordInput) {
      return false;
    }

    const username = this.usernameInput.value.trim();
    const password = this.passwordInput.value;

    if (!username || !password) {
      this.showError("Fill all fields");
      return false;
    }

    if (username.length < 3) {
      this.showError("Username must be at least 3 characters");
      return false;
    }

    if (password.length < 6) {
      this.showError("Password must be at least 6 characters");
      return false;
    }

    if (this.isRegisterMode) {
      if (!this.emailInput) {
        return false;
      }

      const email = this.emailInput.value.trim();
      if (!email) {
        this.showError("Fill the email");
        return false;
      }

      if (!this.isValidEmail(email)) {
        this.showError("Invalid email");
        return false;
      }
    }

    return true;
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  private async performAuth(
    username: string,
    password: string
  ): Promise<{ token: string }> {
    if (this.isRegisterMode) {
      if (!this.emailInput) {
        throw new Error("Email input not found");
      }
      const email = this.emailInput.value.trim();
      this.showError("Registering...");
      return await register(username, email, password);
    } else {
      this.showError("Logging in...");
      return await login(username, password);
    }
  }

  private handleAuthSuccess(authResponse: { token: string }): void {
    this.clearError();
    saveToken(authResponse.token);
    this.networkManager.connect();

    this.networkManager.onAuthSuccess(() => {
      if (this.onLoginSuccessCallback) {
        setTimeout(() => {
          this.onLoginSuccessCallback?.();
        }, LoginScene.AUTH_SUCCESS_DELAY);
      }
    });

    setTimeout(() => {
      this.networkManager.authenticate(authResponse.token);
    }, LoginScene.AUTHENTICATE_DELAY);
  }

  private showError(message: string): void {
    this.clearError();

    this.errorText = new Text(message, {
      fontSize: 16,
      fill: 0xff0000,
      wordWrap: true,
      wordWrapWidth: 600,
    });
    this.errorText.anchor.set(0.5);
    this.errorText.x = 400;
    this.errorText.y = 500;
    this.errorText.zIndex = 1000;
    this.container.addChild(this.errorText);
  }

  onLoginSuccess(callback: () => void): void {
    this.onLoginSuccessCallback = callback;
  }

  destroy(): void {
    const form = document.getElementById("login-form");
    if (form) {
      form.remove();
    }

    this.usernameInput = null;
    this.passwordInput = null;
    this.emailInput = null;
    this.primaryButton = null;
    this.toggleButton = null;
    this.errorText = null;
    this.onLoginSuccessCallback = null;

    this.container.destroy({ children: true });
  }
}
