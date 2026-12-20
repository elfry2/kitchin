
import RefreshToken from "../models/RefreshToken.js";
import { hashRefreshToken } from "../utils/tokens.js";

export const logoutSession = async (
  presentedToken?: string
): Promise<void> => {
  if (!presentedToken) {
    return;
  }

  const tokenHash = hashRefreshToken(presentedToken);

  const storedToken = await RefreshToken.findOne({
    tokenHash,
  });

  if (!storedToken) {
    return;
  }

  // Revoke the complete session family.
  await RefreshToken.updateMany(
    {
      familyId: storedToken.familyId,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    }
  );
};
