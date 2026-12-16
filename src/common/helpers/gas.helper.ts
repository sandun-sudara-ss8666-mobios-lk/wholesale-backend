import fetch from 'node-fetch';

const getToken = async (req: any) => {
  try {
    console.log('dasjsk');
    const userAgent = req.headers['user-agent'];
    const clientIp = req.ip || req.connection.remoteAddress;
    const payload = req.body.user;
    console.log(userAgent);
    console.log(clientIp);

    const response = await fetch(process.env.GAS_BASE_URL + '/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        username: process.env.GAS_USERNAME,
        password: process.env.GAS_PASSWORD,
        payload: payload,
      }),
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': userAgent,
        'X-Client-IP': clientIp,
      },
    });
    const result = await response.json();
    console.log(result);
    return result;
  } catch (error) {
    console.log(error);
    return null;
  }
};

const validateToken = async (req, res, next) => {
  if (req.method === 'OPTIONS') {
    // Allow preflight requests to pass
    return res.sendStatus(200);
  }

  const authorizationHeader = req.headers['authorization'];
  const userAgent = req.headers['user-agent'];
  const clientIp = req.ip || req.connection.remoteAddress;

  try {
    if (!authorizationHeader) {
      return res.status(401).json({ message: 'User not logged in!' });
    }

    // Extract token from Bearer format or use as-is
    let token;
    if (authorizationHeader.startsWith('Bearer ')) {
      token = authorizationHeader.substring(7); // Remove "Bearer " prefix
    } else {
      token = authorizationHeader; // Use as-is for backward compatibility
    }

    console.log('Validating token with GAS...');
    const response = await fetch(
      process.env.GAS_BASE_URL + '/auth/validate-token',
      {
        method: 'POST',
        body: JSON.stringify({
          token: token,
        }),
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': userAgent,
          'X-Client-IP': clientIp,
        },
      },
    );

    if (response.status === 200) {
      // Token is valid, get user information from response
      const gasResponse = await response.json();
      console.log('GAS Token validation successful:', gasResponse);

      // Attach user info to request object in the same format as JWT
      // This assumes GAS returns user information in the response
      req.user = gasResponse?.data?.user.payload;
      req.token = token;

      next(); // Pass control to the next middleware or route handler
    } else {
      // Token is invalid
      console.log('GAS Token validation failed:', response.status);
      return res
        .status(401)
        .json({ message: 'Unauthorized: Invalid Bearer token' });
    }
  } catch (error) {
    console.log('GAS validation error:', error);
    return res
      .status(401)
      .json({ message: 'Unauthorized: Invalid Bearer token' });
  }
};

// Validate a GAS token via /auth/verify-token and return the raw GAS response
const validateTemporaryToken = async (
  token: string,
  req: any = null,
): Promise<{ externalRefId: number } | null> => {
  const userAgent = req?.headers?.['user-agent'];
  const clientIp = req?.ip || req?.connection?.remoteAddress || null;

  try {
    const response = await fetch(
      `${process.env.GAS_BASE_URL}/auth/temporary-token/validate`,
      {
        method: 'POST',
        body: JSON.stringify({ token }),
        headers: {
          'Content-Type': 'application/json',
          ...(userAgent ? { 'User-Agent': userAgent } : {}),
          ...(clientIp ? { 'X-Client-IP': clientIp } : {}),
        },
      },
    );

    const result = (await response.json()) as any;

    if (
      result?.responseCode === '00' &&
      result?.status === 'SUCCESS' &&
      result?.data?.valid &&
      result?.data?.data?.externalRefId != null
    ) {
      return { externalRefId: result.data.data.externalRefId };
    }

    return null;
  } catch (error) {
    console.error('GAS validateTemporaryToken error:', error);
    return null;
  }
};

const refreshTokenGAS = async (Token) => {
  console.log('sadasdsa');
  console.log(Token);
  try {
    const response = await fetch(
      process.env.GAS_BASE_URL + '/auth/refresh-token',
      {
        method: 'POST',
        body: JSON.stringify({
          token: Token,
        }),
        headers: { 'Content-Type': 'application/json' },
      },
    );
    if (response.status == 200) {
      return await response.json();
    } else {
      return null;
    }
  } catch (error) {
    console.log(error);
    return null;
  }
};

const invalidateToken = async ({ ip, userAgent }) => {
  try {
  } catch (error) {}
};

export {
  getToken,
  validateToken,
  validateTemporaryToken,
  refreshTokenGAS,
  invalidateToken,
};
