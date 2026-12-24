'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  Box,
  Button,
  FormControl,
  Grid,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography
} from '@mui/material'
import { grey } from '@mui/material/colors'
import { addUser } from './fetcher'
import useLoader from '@/hooks/useLoader'
import { useRouter } from 'next/navigation'
import { handleErrorProps } from '@/utils/browserutil'
import React from 'react'
import constant from '@/constants'
import ErrorMessage from '@/components/errormessage'
import VtecxApp from '@/typings'
import { useReCaptcha } from 'next-recaptcha-v3'
import { email_regex, password_regexp } from '@/utils/checkutil'
import { VisibilityOff, Visibility } from '@mui/icons-material'

const failedMessage =
  'メール送信に失敗しました。入力されたメールアドレスが合っているかご確認お願いします。'

/**
 * アカウント登録用画面のページ関数
 * @returns HTML
 */
const Main = () => {
  const [email, setEmail] = useState('')
  const [check_email, setCheckEmail] = React.useState<boolean | undefined>()

  const [password, setPassword] = React.useState<string>('')
  const [check_password, checkPassword] = React.useState<boolean | undefined>()

  const [repassword, setRePassword] = React.useState<string>()
  const [disabled, setDisabled] = React.useState<boolean>(true)
  const [showPassword, setShowPassword] = useState(false)
  const [showRePassword, setShowRePassword] = useState(false)

  const handleClickShowPassword = () => {
    setShowPassword(!showPassword)
  }

  const handleClickShowRePassword = () => {
    setShowRePassword(!showRePassword)
  }

  React.useEffect(() => {
    checkPassword(password ? password_regexp.test(password) : undefined)
  }, [password])

  React.useEffect(() => {
    if (check_email && check_password && repassword) {
      setDisabled(password !== repassword)
    } else {
      setDisabled(true)
    }
  }, [check_email, check_password, password, repassword])
  const { loaded, executeRecaptcha } = useReCaptcha()

  const router = useRouter()
  const { setLoader } = useLoader()

  const [error, setError] = React.useState<any>()

  const sendPassResetMail = async () => {
    if (!loaded) {
      setError({
        message: 'reCAPTCHAを読み込めていません。少し待ってから、もう一度お試しください。'
      })
      return
    }
    setError(undefined)
    setLoader(true)
    try {
      // reCAPTCHAトークンを取得
      const reCaptchaToken = executeRecaptcha ? await executeRecaptcha('adduser') : ''
      const res: VtecxApp.Feed | handleErrorProps | undefined = await addUser(
        email,
        password,
        reCaptchaToken
      )
      if (res && 'feed' in res) {
        router.push('/signup/complete')
      } else {
        setError({ message: failedMessage })
      }
    } catch (e) {
      console.error(e)
      setError({ message: failedMessage })
    }
    setLoader(false)
  }

  return (
    <>
      <div style={{ marginTop: '100px' }}>
        <Grid container spacing={4} sx={{ justifyContent: 'center' }}>
          <Grid size={{ xs: 12, md: 5 }}>
            <Stack spacing={4}>
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="h5" gutterBottom component={'div'}>
                  {constant.app_name}
                </Typography>
                <Typography variant="h5" gutterBottom>
                  {'アカウント登録'}
                </Typography>
              </Box>

              <ErrorMessage message={error?.message} />

              <Box>
                <FormControl fullWidth variant="outlined">
                  <TextField
                    type="email"
                    label="メールアドレス"
                    size="small"
                    value={email}
                    onChange={(event: any) => {
                      setCheckEmail(email_regex.test(event.target.value))
                      setEmail(event.target.value)
                    }}
                    slotProps={{
                      inputLabel: {
                        shrink: true
                      }
                    }}
                    error={check_email === true || check_email === false ? !check_email : undefined}
                  />
                </FormControl>
              </Box>

              <Box>
                <TextField
                  name="new_password"
                  size="small"
                  slotProps={{
                    inputLabel: {
                      shrink: true
                    },

                    input: {
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            aria-label="パスワードの表示を切り替える"
                            onClick={handleClickShowPassword}
                            edge="end"
                          >
                            {showPassword ? <VisibilityOff /> : <Visibility />}
                          </IconButton>
                        </InputAdornment>
                      )
                    }
                  }}
                  fullWidth
                  onChange={(_e: React.ChangeEvent<HTMLInputElement>) => {
                    const value = _e.target.value
                    setPassword(value)
                  }}
                  type={showPassword ? 'text' : 'password'}
                  defaultValue={password}
                  error={
                    check_password === true || check_password === false
                      ? !check_password
                      : undefined
                  }
                />
                <Typography variant="caption" color={check_password ? undefined : 'error'}>
                  {constant.check_password_comment}
                </Typography>
              </Box>

              <Box>
                <TextField
                  name="re_new_password"
                  size="small"
                  slotProps={{
                    inputLabel: {
                      shrink: true
                    },

                    input: {
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            aria-label="パスワードの表示を切り替える"
                            onClick={handleClickShowRePassword}
                            edge="end"
                          >
                            {showRePassword ? <VisibilityOff /> : <Visibility />}
                          </IconButton>
                        </InputAdornment>
                      )
                    }
                  }}
                  onChange={(_e: React.ChangeEvent<HTMLInputElement>) => {
                    setRePassword(_e.target.value)
                  }}
                  fullWidth
                  defaultValue={repassword}
                  type={showRePassword ? 'text' : 'password'}
                  error={password ? password !== repassword : undefined}
                />
              </Box>
              <Box>
                <FormControl fullWidth variant="outlined">
                  <Button
                    variant="contained"
                    size="small"
                    disabled={disabled}
                    onClick={() => {
                      sendPassResetMail()
                    }}
                  >
                    アカウント登録メールの送信
                  </Button>
                </FormControl>

                <Typography variant="caption" sx={{ color: grey[500] }}>
                  This site is protected by reCAPTCHA.
                </Typography>
              </Box>
              <Box sx={{ textAlign: 'center' }}>
                <Link href={'/login'}>
                  <Typography variant="caption">ログイン画面に戻る</Typography>
                </Link>
              </Box>
            </Stack>
          </Grid>
        </Grid>
      </div>
    </>
  )
}

export default Main
