<script setup>
import { ref, reactive, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import {
  Mail, Lock, User, Eye, EyeOff, ArrowRight, Loader2,
  Sparkles, CheckCircle2, AlertCircle, ShieldCheck,
} from 'lucide-vue-next'
import { useAuthStore } from '../stores/auth'
import { isFirebaseConfigured } from '../firebase/config'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()

const configured = isFirebaseConfigured
const mode = ref('login')
const form = reactive({ name: '', email: '', password: '', confirm: '' })
const showPassword = ref(false)
const showConfirm = ref(false)
const notice = ref('')

const isRegister = computed(() => mode.value === 'register')

const features = [
  'Multi-format lessons, quizzes & assignments',
  'Elegant analytics for every learner',
  'Secure sign-in with email or Google',
]

const switchMode = (next) => {
  if (mode.value === next) return
  mode.value = next
  auth.clearError()
  notice.value = ''
  form.password = ''
  form.confirm = ''
}

const redirectAfterAuth = () => {
  const target = typeof route.query.redirect === 'string' ? route.query.redirect : '/dashboard'
  router.replace(target)
}

const submit = async () => {
  if (auth.loading) return
  notice.value = ''

  if (isRegister.value) {
    if (form.password.length < 6) {
      auth.error = 'Password must be at least 6 characters.'
      return
    }
    if (form.password !== form.confirm) {
      auth.error = 'Passwords do not match.'
      return
    }
  }

  try {
    if (isRegister.value) await auth.register(form.name, form.email, form.password)
    else await auth.login(form.email, form.password)
    redirectAfterAuth()
  } catch {
    /* store surfaces the message */
  }
}

const google = async () => {
  if (auth.loading) return
  notice.value = ''
  try {
    await auth.loginWithGoogle()
    redirectAfterAuth()
  } catch {
    /* store surfaces the message */
  }
}

const forgot = async () => {
  notice.value = ''
  try {
    await auth.resetPassword(form.email)
    notice.value = `Password reset link sent to ${form.email.trim()}.`
  } catch {
    /* store surfaces the message */
  }
}
</script>

<template>
  <div class="grid min-h-screen lg:grid-cols-2">
    <!-- Brand panel -->
    <section class="relative hidden overflow-hidden bg-ink-950 p-12 text-slate-300 lg:flex lg:flex-col lg:justify-between">
      <div class="pointer-events-none absolute -left-24 top-1/3 h-96 w-96 rounded-full bg-gold-500/20 blur-3xl animate-float" />
      <div class="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-gold-400/10 blur-3xl" />
      <div
        class="pointer-events-none absolute inset-0 opacity-[0.06]"
        style="background-image: radial-gradient(#f0d996 1px, transparent 1px); background-size: 22px 22px"
      />

      <!-- Brand -->
      <div class="relative flex items-center gap-3">
        <div class="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-gold-300 to-gold-600 text-ink-950 shadow-lg shadow-gold-500/30">
          <Sparkles class="h-6 w-6" />
        </div>
        <div class="leading-tight">
          <p class="font-display text-xl font-bold text-white">Gki<span class="text-shimmer">Menteng</span></p>
          <p class="text-[11px] uppercase tracking-[0.25em] text-gold-400">Learning Suite</p>
        </div>
      </div>

      <!-- Headline -->
      <div class="relative max-w-md">
        <p class="text-xs font-semibold uppercase tracking-[0.35em] text-gold-400">Welcome to the suite</p>
        <h1 class="mt-4 font-display text-5xl font-bold leading-[1.1] text-white">
          Where learning feels <span class="text-shimmer">exceptional.</span>
        </h1>
        <p class="mt-5 text-sm leading-relaxed text-slate-400">
          Courses, lessons, assessments and analytics — crafted into one refined workspace for teachers and students.
        </p>

        <ul class="mt-9 space-y-4">
          <li v-for="f in features" :key="f" class="flex items-center gap-3">
            <span class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-500/15 text-gold-300 ring-1 ring-gold-500/30">
              <CheckCircle2 class="h-4 w-4" />
            </span>
            <span class="text-sm text-slate-300">{{ f }}</span>
          </li>
        </ul>
      </div>

      <!-- Quote -->
      <div class="relative rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
        <p class="font-display text-lg italic text-slate-200">“The most elegant LMS our faculty has ever used.”</p>
        <p class="mt-2 text-[11px] uppercase tracking-[0.2em] text-gold-400">Dean of Academics · GKI Menteng</p>
      </div>
    </section>

    <!-- Form panel -->
    <section class="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-100 px-4 py-10 sm:px-8">
      <div class="pointer-events-none absolute -right-24 top-0 h-72 w-72 rounded-full bg-gold-300/20 blur-3xl" />
      <div class="pointer-events-none absolute -left-20 bottom-0 h-64 w-64 rounded-full bg-ink-800/5 blur-3xl" />

      <div class="relative w-full max-w-md animate-fade-up">
        <!-- Mobile brand -->
        <div class="mb-8 flex items-center justify-center gap-3 lg:hidden">
          <div class="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-gold-300 to-gold-600 text-ink-950 shadow-lg shadow-gold-500/30">
            <Sparkles class="h-6 w-6" />
          </div>
          <div class="leading-tight">
            <p class="font-display text-xl font-bold text-ink-950">Gki<span class="text-shimmer">Menteng</span></p>
            <p class="text-[11px] uppercase tracking-[0.25em] text-gold-600">Learning Suite</p>
          </div>
        </div>

        <div class="rounded-3xl border border-white/70 bg-white/80 p-7 shadow-[0_30px_80px_-30px_rgba(10,13,23,0.35)] backdrop-blur-xl sm:p-9">
          <!-- Heading -->
          <div class="text-center">
            <h2 class="font-display text-3xl font-bold text-ink-950">
              {{ isRegister ? 'Create your account' : 'Welcome back' }}
            </h2>
            <p class="mt-1.5 text-sm text-slate-500">
              {{ isRegister ? 'Start your journey in less than a minute.' : 'Sign in to continue to your learning suite.' }}
            </p>
          </div>

          <!-- Mode toggle -->
          <div class="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              class="rounded-lg px-4 py-2 text-sm font-semibold transition duration-200"
              :class="!isRegister ? 'bg-white text-ink-950 shadow-sm' : 'text-slate-500 hover:text-slate-700'"
              @click="switchMode('login')"
            >Sign In</button>
            <button
              type="button"
              class="rounded-lg px-4 py-2 text-sm font-semibold transition duration-200"
              :class="isRegister ? 'bg-white text-ink-950 shadow-sm' : 'text-slate-500 hover:text-slate-700'"
              @click="switchMode('register')"
            >Register</button>
          </div>

          <!-- Configuration warning -->
          <div v-if="!configured" class="mt-5 flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-xs font-medium text-amber-700 ring-1 ring-amber-200">
            <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
            <span>Firebase is not configured. Add your <code>VITE_FIREBASE_*</code> keys to <code>.env</code> and restart the dev server.</span>
          </div>

          <!-- Error / notice -->
          <Transition name="fade">
            <div v-if="auth.error" class="mt-5 flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-600 ring-1 ring-rose-200">
              <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
              <span>{{ auth.error }}</span>
            </div>
          </Transition>
          <Transition name="fade">
            <div v-if="notice" class="mt-5 flex items-start gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 ring-1 ring-emerald-200">
              <CheckCircle2 class="mt-0.5 h-4 w-4 shrink-0" />
              <span>{{ notice }}</span>
            </div>
          </Transition>

          <!-- Form -->
          <form class="mt-5 space-y-4" @submit.prevent="submit">
            <div v-if="isRegister">
              <label class="label" for="name">Full name</label>
              <div class="relative">
                <User class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input id="name" v-model="form.name" type="text" autocomplete="name" required class="input pl-10" placeholder="Adrian Siregar" />
              </div>
            </div>

            <div>
              <label class="label" for="email">Email address</label>
              <div class="relative">
                <Mail class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input id="email" v-model="form.email" type="email" autocomplete="email" required class="input pl-10" placeholder="you@example.com" />
              </div>
            </div>

            <div>
              <div class="mb-1.5 flex items-center justify-between">
                <label class="text-xs font-semibold uppercase tracking-wider text-slate-500" for="password">Password</label>
                <button
                  v-if="!isRegister"
                  type="button"
                  class="text-xs font-semibold text-gold-600 transition hover:text-gold-700"
                  @click="forgot"
                >Forgot?</button>
              </div>
              <div class="relative">
                <Lock class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  v-model="form.password"
                  :type="showPassword ? 'text' : 'password'"
                  :autocomplete="isRegister ? 'new-password' : 'current-password'"
                  required
                  minlength="6"
                  class="input pl-10 pr-11"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  class="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                  :aria-label="showPassword ? 'Hide password' : 'Show password'"
                  @click="showPassword = !showPassword"
                >
                  <EyeOff v-if="showPassword" class="h-4 w-4" />
                  <Eye v-else class="h-4 w-4" />
                </button>
              </div>
            </div>

            <div v-if="isRegister">
              <label class="label" for="confirm">Confirm password</label>
              <div class="relative">
                <ShieldCheck class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="confirm"
                  v-model="form.confirm"
                  :type="showConfirm ? 'text' : 'password'"
                  autocomplete="new-password"
                  required
                  minlength="6"
                  class="input pl-10 pr-11"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  class="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                  :aria-label="showConfirm ? 'Hide password' : 'Show password'"
                  @click="showConfirm = !showConfirm"
                >
                  <EyeOff v-if="showConfirm" class="h-4 w-4" />
                  <Eye v-else class="h-4 w-4" />
                </button>
              </div>
            </div>

            <button type="submit" class="btn-gold group w-full py-3" :disabled="auth.loading">
              <Loader2 v-if="auth.loading" class="h-4 w-4 animate-spin" />
              <span>{{ isRegister ? 'Create Account' : 'Sign In' }}</span>
              <ArrowRight v-if="!auth.loading" class="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </form>

          <!-- Divider -->
          <div class="my-5 flex items-center gap-3 text-xs font-medium text-slate-400">
            <span class="h-px flex-1 bg-slate-200" />
            or continue with
            <span class="h-px flex-1 bg-slate-200" />
          </div>

          <!-- Google -->
          <button type="button" class="btn-ghost w-full py-3" :disabled="auth.loading" @click="google">
            <svg class="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
              <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z" />
            </svg>
            Continue with Google
          </button>

          <p class="mt-6 text-center text-[11px] leading-relaxed text-slate-400">
            By continuing you agree to our
            <span class="font-semibold text-slate-500">Terms of Service</span> and
            <span class="font-semibold text-slate-500">Privacy Policy</span>.
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: all 0.25s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; transform: translateY(-6px); }
</style>
