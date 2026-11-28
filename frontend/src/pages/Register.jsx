import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import api from '../services/api'
import './Register.css'

const registerSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(3, 'First name must be at least 3 characters')
    .max(20, 'First name must be at most 20 characters'),
  lastName: z
    .string()
    .trim()
    .min(3, 'Last name must be at least 3 characters')
    .max(20, 'Last name must be at most 20 characters'),
  emailId: z.string().trim().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[a-z]/, 'Password must include a lowercase letter')
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[0-9]/, 'Password must include a number')
    .regex(/[^A-Za-z0-9]/, 'Password must include a special character'),
})

const extractErrorMessage = (error, fallback) => {
  const responseData = error.response?.data
  return typeof responseData === 'string'
    ? responseData
    : responseData?.message || fallback
}

function Register() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [guestLoading, setGuestLoading] = useState(false)
  const [serverError, setServerError] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
  })

  const onSubmit = async (data) => {
    try {
      setLoading(true)
      setServerError('')

      await api.post('/user/register', {
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        emailId: data.emailId.trim(),
        password: data.password,
      })

      navigate('/problems')
    } catch (error) {
      setServerError(
        extractErrorMessage(error, 'Registration failed. Please try again.')
      )
    } finally {
      setLoading(false)
    }
  }

  const handleGuestLogin = async () => {
    try {
      setGuestLoading(true)
      setServerError('')

      await api.post('/user/guest')

      navigate('/problems')
    } catch (error) {
      setServerError(
        extractErrorMessage(error, 'Guest login failed. Please try again.')
      )
    } finally {
      setGuestLoading(false)
    }
  }

  return (
    <main className="register-page">
      <div className="register-orb register-orb-one" />
      <div className="register-orb register-orb-two" />

      <div className="register-container">
        {/* LEFT: product / coding showcase */}
        <section className="register-left">
          <div className="register-grid" />

          <div className="register-brand">
            <div className="register-code-icon">
              &lt;/&gt;
            </div>

            <div>
              <div className="register-brand-title">LeetCode Clone</div>

              <div className="register-pill">
                <span className="register-pill-dot" />
                CODE&nbsp;&nbsp;•&nbsp;&nbsp;SOLVE&nbsp;&nbsp;•&nbsp;&nbsp;IMPROVE
              </div>
            </div>
          </div>

          <div className="register-hero">
            <h1>
              Start.
              <br />
              <span>Code.</span>
              <br />
              Conquer.
            </h1>

            <p>
              Create your account, practice coding problems, sharpen your
              algorithms, and track your progress as you become a better
              problem solver.
            </p>
          </div>

          <div className="register-terminal">
            <div className="terminal-header">
              <div className="terminal-dots">
                <span />
                <span />
                <span />
              </div>

              <span className="terminal-file">solution.cpp</span>
              <span className="terminal-status">●</span>
            </div>

            <div className="terminal-body">
              <div className="code-line">
                <span className="code-purple">#include</span>
                <span className="code-white">&lt;iostream&gt;</span>
              </div>

              <div className="code-line">
                <span className="code-purple">using</span>
                <span className="code-white"> namespace std;</span>
              </div>

              <div className="code-line">&nbsp;</div>

              <div className="code-line">
                <span className="code-purple">int</span>
                <span className="code-white"> main() {'{'}</span>
              </div>

              <div className="code-line code-indent">
                <span className="code-purple">int</span>
                <span className="code-white"> a = </span>
                <span className="code-number code-number-one">4</span>
                <span className="code-white">;</span>
              </div>

              <div className="code-line code-indent">
                <span className="code-purple">int</span>
                <span className="code-white"> b = </span>
                <span className="code-number code-number-two">7</span>
                <span className="code-white">;</span>
              </div>

              <div className="code-line code-indent">
                <span className="code-white">cout &lt;&lt; a + b;</span>
                <span className="terminal-cursor" />
              </div>

              <div className="code-line">
                <span className="code-white">{'}'}</span>
              </div>

              <div className="terminal-output">
                <span>&gt; output:</span>
                <strong>11</strong>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT: registration form */}
        <section className="register-right">
          <div className="register-form-wrap">
            <div className="register-heading">
              <div className="register-heading-top">
                <div className="register-login-icon">
                  <span>&gt;_</span>
                </div>
                <h2>Create your account</h2>
              </div>
              <p>Join the community and start solving problems.</p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="register-form">
              <div className="name-row">
                <div className="field-group">
                  <label htmlFor="firstName">First name</label>

                  <input
                    id="firstName"
                    type="text"
                    placeholder="Pritam"
                    {...register('firstName')}
                    className={errors.firstName ? 'field-error' : ''}
                  />

                  {errors.firstName && (
                    <p className="error-message">
                      {errors.firstName.message}
                    </p>
                  )}
                </div>

                <div className="field-group">
                  <label htmlFor="lastName">Last name</label>

                  <input
                    id="lastName"
                    type="text"
                    placeholder="Maity"
                    {...register('lastName')}
                    className={errors.lastName ? 'field-error' : ''}
                  />

                  {errors.lastName && (
                    <p className="error-message">
                      {errors.lastName.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="emailId">Email address</label>

                <input
                  id="emailId"
                  type="email"
                  placeholder="you@example.com"
                  {...register('emailId')}
                  className={errors.emailId ? 'field-error' : ''}
                />

                {errors.emailId && (
                  <p className="error-message">
                    {errors.emailId.message}
                  </p>
                )}
              </div>

              <div className="field-group">
                <label htmlFor="password">Password</label>

                <input
                  id="password"
                  type="password"
                  placeholder="Min 8 chars, upper, lower, number & symbol"
                  {...register('password')}
                  className={errors.password ? 'field-error' : ''}
                />

                {errors.password && (
                  <p className="error-message">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {serverError && (
                <div className="register-server-error" role="alert">
                  {serverError}
                </div>
              )}

              <button
                type="submit"
                className="register-submit"
                disabled={loading || guestLoading}
              >
                <span>{loading ? 'Creating account...' : 'Create account'}</span>
                <span className="register-arrow">→</span>
              </button>
            </form>

            <div className="register-footer">
              Already have an account?
              <Link to="/login">Sign in</Link>
            </div>

            <div className="register-guest-divider">
              <span>or</span>
            </div>

            <div className="register-guest-section">
              <button
                type="button"
                className="register-guest-btn"
                onClick={handleGuestLogin}
                disabled={loading || guestLoading}
              >
                <span>
                  {guestLoading ? 'Starting guest session...' : 'Login as Guest'}
                </span>
                <span className="register-arrow">→</span>
              </button>
              <p className="register-guest-note">
                3-hour session · Run, submit &amp; favorite problems · Read-only discussions
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}

export default Register
