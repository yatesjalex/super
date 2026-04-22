import Link from 'next/link';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';

export default function HomePage() {
  return (
    <Box
      component="main"
      sx={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
        px: 3,
        textAlign: 'center',
      }}
    >
      <Typography variant="h3" component="h1" sx={{ fontWeight: 700 }}>
        Super — My Activity demo
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 480 }}>
        Reward-clarity redesign for Super.com&rsquo;s Earn surface.
      </Typography>
      <Typography variant="body2" color="text.secondary">
        By Alex Yates
      </Typography>
      <Button component={Link} href="/earn/activity" variant="contained" size="large">
        Open My Activity
      </Button>
    </Box>
  );
}
