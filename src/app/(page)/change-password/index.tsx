'use client'

import { useState } from 'react'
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
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { handleErrorProps } from '@/utils/browserutil'
import React from 'react'
import VtecxApp from '@/typings'
import { changePassword } from './fetcher'
import { VisibilityOff, Visibility } from '@mui/icons-material'
import { password_regexp } from '@/utils/checkutil'
import constant from '@/constants'
import ErrorMessage from '@/components/errormessage'

/**
 * URLパラメータを、デコードせずに取り出す（そのままAPIに渡すため）
 * @param name パラメータ名
 * @returns 値。なければ空文字
 */
const getRawParameter = (name: string): string => {
  const param = location.search
    .slice(1)
    .split('&')
    .find((p) => p.startsWith(`${name}=`))
  return param ? param.slice(name.length + 1) : ''
}

/**
 * パスワード変更ページ関数
 * @returns HTML
 */
const Main = () => {
  const router = useRouter()
  const [error, setError] = React.useState<any>()

  const [passreset_token] = useState<string>(() => getRawParameter('_passreset_token'))
  const [rxid] = useState<string>(() => getRawParameter('_RXID'))
  const isValidUrl = !!passreset_token && !!rxid

  const [check_password, checkPassword] = React.useState<boolean | undefined>()
  const [password, setPassword] = React.useState<string>()
  const [repassword, setRePassword] = React.useState<string>()
  const [disabled, setDisabled] = React.useState<boolean>(true)
  const [showPassword, setShowPassword] = useState(false)
  const [showRePassword, setShowRePassword] = useState(false)

  const changePass = async () => {
    if (password) {
      setError(undefined)
      const res: VtecxApp.Feed | handleErrorProps | undefined = await changePassword(
        password,
        passreset_token,
        rxid
      )
      if (res) {
        if ('feed' in res) {
          router.push('/change-password/complete')
        } else if ('error' in res) {
          res.error.message =
            'パスワード変更に失敗しました。再度パスワード変更メールの送信からやり直してください。'
          setError(res.error)
        }
      }
    }
  }

  const handleClickShowPassword = () => {
    setShowPassword(!showPassword)
  }

  const handleClickShowRePassword = () => {
    setShowRePassword(!showRePassword)
  }

  const checkDisabled = React.useCallback(
    (_value?: string) => {
      if (check_password && _value) {
        setDisabled(password !== repassword)
      } else {
        setDisabled(true)
      }
    },
    [check_password, password, repassword]
  )

  React.useEffect(() => {
    checkPassword(password ? password_regexp.test(password) : undefined)
  }, [password])

  React.useEffect(() => {
    checkDisabled(repassword)
  }, [repassword, checkDisabled])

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
                  {'パスワードの再設定'}
                </Typography>
              </Box>

              <ErrorMessage
                message={
                  isValidUrl
                    ? error?.message
                    : 'URLが正しくありません。パスワード再設定メールのリンクから開き直してください。'
                }
              />

              {!isValidUrl && (
                <Box sx={{ textAlign: 'center' }}>
                  <Link href={'/forgot-password'}>
                    <Typography variant="caption">パスワード再設定メールを送信する</Typography>
                  </Link>
                </Box>
              )}

              {isValidUrl && (
                <>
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
                        check_password === false || check_password === true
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
                        onClick={() => {
                          changePass()
                        }}
                        disabled={disabled}
                      >
                        パスワードの再設定
                      </Button>
                    </FormControl>
                  </Box>
                </>
              )}
            </Stack>
          </Grid>
        </Grid>
      </div>
    </>
  )
}

export default Main
