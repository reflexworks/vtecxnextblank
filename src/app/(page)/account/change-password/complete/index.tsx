'use client'

import { Box, Button, Grid, Stack, Typography } from '@mui/material'
import React from 'react'
import constant from '@/constants'
import { useRouter } from 'next/navigation'

const ChangePasswordComplete = () => {
  const router = useRouter()
  return (
    <React.Fragment>
      <div style={{ marginTop: '100px' }}>
        <Grid container spacing={4} sx={{ justifyContent: 'center' }}>
          <Grid size={{ xs: 12, md: 5 }}>
            <Stack spacing={4}>
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="h5" gutterBottom component="div">
                  {constant.app_name}
                </Typography>
              </Box>
              <Box sx={{ textAlign: 'center' }}>
                <Typography component="div">パスワードを変更しました</Typography>
                <Typography sx={{ bottom: 5 }}>
                  次回のログインからは、新しいパスワードでログインしてください
                </Typography>
                <Button onClick={() => router.push('/')}>トップページへ戻る</Button>
              </Box>
            </Stack>
          </Grid>
        </Grid>
      </div>
    </React.Fragment>
  )
}

export default ChangePasswordComplete
