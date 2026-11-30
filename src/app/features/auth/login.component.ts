import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideEye, lucideEyeOff, lucideLock, lucideUser } from '@ng-icons/lucide';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmationService } from '../../core/services/confirmation.service';
import { ZardButtonComponent } from 'Common-UI/v2/ui/button';
import { ZardFormImports } from 'Common-UI/v2/ui/form';
import { ZardInputDirective } from 'Common-UI/v2/ui/input';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ZardButtonComponent, ZardFormImports, ZardInputDirective, NgIcon],
  providers: [provideIcons({ lucideUser, lucideLock, lucideEye, lucideEyeOff })],
  templateUrl: './login.component.html',
  host: { class: 'block min-h-screen' },
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly confirmation = inject(ConfirmationService);

  private readonly userNameInput =
    viewChild.required<ElementRef<HTMLInputElement>>('userNameInput');

  constructor() {
    afterNextRender(() => this.userNameInput().nativeElement.focus());
  }

  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly form = this.fb.group({
    userName: ['', Validators.required],
    password: ['', Validators.required],
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { userName, password } = this.form.getRawValue();
    this.attempt(userName.trim(), password, false);
  }

  /**
   * MMU-UI's flow: sign in; if the account is already signed in elsewhere, offer to end that
   * session (user/logOutUserFromConcurrentSession) and retry once with doLogout = true.
   */
  private attempt(userName: string, password: string, doLogout: boolean): void {
    this.submitting.set(true);
    this.auth.login(userName, password, doLogout).subscribe({
      next: (out) => {
        this.submitting.set(false);
        if (out.kind === 'ok') {
          this.router.navigate(['/home']);
        } else if (out.kind === 'already-logged-in' && !doLogout) {
          this.confirmation
            .confirm('Already signed in', out.message, {
              okText: 'Sign out other session',
              cancelText: 'Cancel',
            })
            .subscribe((yes) => {
              if (yes) this.endOtherSession(userName, password);
            });
        } else {
          this.confirmation.alert(out.message, 'error', 'Sign in failed');
        }
      },
      error: () => {
        // 5xx / network errors were already toasted by the error interceptor.
        this.submitting.set(false);
      },
    });
  }

  private endOtherSession(userName: string, password: string): void {
    this.submitting.set(true);
    this.auth.logoutPreviousSession(userName).subscribe({
      next: (res) => {
        if (res.statusCode === 200) {
          this.attempt(userName, password, true);
        } else {
          this.submitting.set(false);
          this.confirmation.alert(
            res.errorMessage ?? 'Could not sign out the other session.',
            'error',
            'Sign in failed',
          );
        }
      },
      error: () => this.submitting.set(false),
    });
  }
}
