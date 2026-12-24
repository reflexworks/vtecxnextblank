'use client'

import { useState } from 'react'
import Link from 'next/link'
import { getAuthToken } from '@vtecx/vtecxauth'
import { Box, Button, FormControl, Grid, Stack, TextField, Typography } from '@mui/material'
import { grey } from '@mui/material/colors'
import { login } from './fetcher'
import useLoader from '@/hooks/useLoader'
import { useRouter } from 'next/navigation'
import { handleErrorProps } from '@/utils/browserutil'
import React from 'react'
import constant from '@/constants'
import ErrorMessage from '@/components/errormessage'
import VtecxApp from '@/typings'
import { useReCaptcha } from 'next-recaptcha-v3'

const failedMessage = 'ログイン処理に失敗しました。時間をおいて、もう一度お試しください。'

/**
 * ページ関数
 * @returns HTML
 */
const Main = () => {
  const [username, setUsername] = useState('')
  const [pswrd, setPswrd] = useState('')

  const router = useRouter()
  const { loader, setLoader } = useLoader()

  const [error, setError] = React.useState<any>()

  const { loaded, executeRecaptcha } = useReCaptcha()

  const handleClickLogin = async () => {
    //console.log(`[handleClickLogin start] username=${username}, pass=${pswrd}`)
    // if the component is not mounted ye
    if (loader) {
      return
    }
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
      const reCaptchaToken = executeRecaptcha ? await executeRecaptcha('login') : ''
      // WSSEを生成
      const wsse = getAuthToken(username, pswrd)
      // ログイン
      const retStr: string | handleErrorProps | undefined | VtecxApp.Entry = await login(
        wsse,
        reCaptchaToken,
        'login'
      )
      if (retStr) {
        if (typeof retStr === 'string') {
          router.push('/')
        } else if ('error' in retStr) {
          const { status, message } = retStr.error
          // 401・403 以外は、画面に出せるメッセージが入っていない
          setError({
            message: status === 401 || status === 403 ? message : failedMessage
          })
        }
      }
    } catch (e) {
      console.error(e)
      setError({ message: failedMessage })
    }
    setLoader(false)
    //console.log(`[handleClickLogin end ${retStr}]`)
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
                  ログイン
                </Typography>
              </Box>

              <ErrorMessage message={error?.message} />
              <Box>
                <FormControl fullWidth variant="outlined">
                  <TextField
                    type=""
                    label="アカウントID"
                    size="small"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    slotProps={{
                      inputLabel: {
                        shrink: true
                      }
                    }}
                  />
                </FormControl>
              </Box>
              <Box>
                <FormControl fullWidth variant="outlined">
                  <TextField
                    type="password"
                    label="パスワード"
                    size="small"
                    value={pswrd}
                    onChange={(event) => setPswrd(event.target.value)}
                    slotProps={{
                      inputLabel: {
                        shrink: true
                      }
                    }}
                  />
                </FormControl>
              </Box>
              <Box>
                <FormControl fullWidth variant="outlined">
                  <Button variant="contained" size="small" onClick={handleClickLogin}>
                    ログイン
                  </Button>
                </FormControl>
                <Typography variant="caption" sx={{ color: grey[500] }}>
                  This site is protected by reCAPTCHA.
                </Typography>
              </Box>
              <Box sx={{ textAlign: 'center' }}>
                <Link href={'/signup'}>
                  <Typography variant="caption">新規登録はこちら</Typography>
                </Link>
              </Box>
              <Box sx={{ textAlign: 'center' }}>
                <Link href={'/forgot-password'}>
                  <Typography variant="caption">パスワードをお忘れの方はこちら</Typography>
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
