'use client'
import { Box, Button, Grid, Stack, Typography } from '@mui/material'
import React from 'react'
import constant from '@/constants'
import { useRouter } from 'next/navigation'

/**
 * パスワード再設定完了画面のページ関数
 * @returns HTML
 */
const ChangePasswordComplete = () => {
  const router = useRouter()
  return (
    <React.Fragment>
      <div style={{ marginTop: '100px' }}>
        <Grid container spacing={4} sx={{ justifyContent: 'center' }}>
          <Grid size={{ xs: 12, md: 5 }}>
            <Stack spacing={4}>
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="h5" gutterBottom component={'div'}>
                  {constant.app_name}
                </Typography>
              </Box>

              <Box sx={{ textAlign: 'center' }}>
                <Typography component={'div'}>パスワードの再設定を行いました</Typography>
                <Typography sx={{ bottom: 5 }}>
                  次回のログインからは、再設定したパスワードでログインしてください
                </Typography>
                <Button
                  onClick={() => {
                    router.push('/login')
                  }}
                >
                  ログイン画面に移動する
                </Button>
              </Box>
            </Stack>
          </Grid>
        </Grid>
      </div>
    </React.Fragment>
  )
}

export default ChangePasswordComplete
