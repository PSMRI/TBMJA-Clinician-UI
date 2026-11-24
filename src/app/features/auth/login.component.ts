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
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmationService } from '../../core/services/confirmation.service';
import { ZardButtonComponent } from 'Common-UI/v2/ui/button';
import { ZardFormImports } from 'Common-UI/v2/ui/form';
import { ZardInputDirective } from 'Common-UI/v2/ui/input';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ZardButtonComponent, ZardFormImports, ZardInputDirective],
  templateUrl: './login.component.html',
  host: { class: 'block min-h-screen' },
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly confirmation = inject(ConfirmationService);

  /** Demo credentials hint - never shown in production builds. */
  protected readonly showDemoHint = !environment.production;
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
    this.submitting.set(true);
    const { userName, password } = this.form.getRawValue();
    this.auth.login(userName.trim(), password).subscribe({
      next: (res) => {
        this.submitting.set(false);
        if (res.statusCode === 200) {
          this.router.navigate(['/home']);
        } else {
          this.confirmation.alert(res.errorMessage ?? 'Login failed.', 'error', 'Sign in failed');
        }
      },
      error: () => {
        // 5xx / network errors were already toasted by the error interceptor.
        this.submitting.set(false);
      },
    });
  }
}
