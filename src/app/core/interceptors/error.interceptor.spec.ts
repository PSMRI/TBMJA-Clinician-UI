import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ErrorStateService } from '../error/error-state.service';
import { SessionTimeoutService } from '../services/session-timeout.service';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  const session = jasmine.createSpyObj<SessionTimeoutService>('SessionTimeoutService', [
    'expire',
    'touch',
    'reset',
  ]);
  const errors = jasmine.createSpyObj<ErrorStateService>('ErrorStateService', ['notify']);

  beforeEach(() => {
    session.expire.calls.reset();
    session.touch.calls.reset();
    errors.notify.calls.reset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: SessionTimeoutService, useValue: session },
        { provide: ErrorStateService, useValue: errors },
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => ctrl.verify());

  it('expires the session on HTTP 401 and swallows the error', () => {
    const next = jasmine.createSpy('next');
    const err = jasmine.createSpy('err');
    http.get('/api/patients').subscribe({ next, error: err });
    ctrl.expectOne('/api/patients').flush('', { status: 401, statusText: 'Unauthorized' });
    expect(session.expire).toHaveBeenCalledTimes(1);
    expect(next).not.toHaveBeenCalled();
    expect(err).not.toHaveBeenCalled();
  });

  it('expires the session on envelope statusCode 5002 (HTTP 200)', () => {
    http.get('/api/patients').subscribe({ error: () => undefined });
    ctrl.expectOne('/api/patients').flush({ statusCode: 5002, errorMessage: 'gone' });
    expect(session.expire).toHaveBeenCalledWith('gone');
  });

  it('does not treat a failed login (401) as session expiry', () => {
    const err = jasmine.createSpy('err');
    http.post('/api/user/userAuthenticate', {}).subscribe({ error: err });
    ctrl
      .expectOne('/api/user/userAuthenticate')
      .flush('', { status: 401, statusText: 'Unauthorized' });
    expect(session.expire).not.toHaveBeenCalled();
    expect(err).toHaveBeenCalled();
  });

  it('toasts on 5xx and still propagates the error', () => {
    const err = jasmine.createSpy('err');
    http.get('/api/x').subscribe({ error: err });
    ctrl.expectOne('/api/x').flush('', { status: 500, statusText: 'Server Error' });
    expect(errors.notify).toHaveBeenCalled();
    expect(err).toHaveBeenCalled();
  });

  it('restarts the idle timer after a successful call', () => {
    http.get('/api/x').subscribe();
    ctrl.expectOne('/api/x').flush({ statusCode: 200, data: [] });
    expect(session.touch).toHaveBeenCalled();
  });
});
