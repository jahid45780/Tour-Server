/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
import { NextFunction, Request, Response } from "express"
import { catchAsync } from "../../utils/catchAsync"
import { sentResponse } from "../../utils/sendResponse"
import  httpStatue  from "http-status-codes";
import { authService } from "./auth.service";
import AppError from "../../errorHerplrs/appError";
import { authCookieOptions, setAuthCookie } from "../../utils/setCookie";
import { JwtPayload } from "jsonwebtoken";
import { createUserToken } from "../../utils/userTokens";
import { envVers } from "../../config/env";
import passport from "passport";
import  httpStatus  from 'http-status-codes';

// const credentialsLogin = catchAsync(async(req:Request, res:Response, next:NextFunction)=>{
  

//       passport.authenticate( "local", async (err:any, user:any, info:any)=>{


//         if(err){
//          return next( new AppError (401, err) )
//         }

//         if(!user){
//           // return next("user  does not exited")
//           return next( new AppError (401, info.message) )
//         }

//     const userTokens = await createUserToken(user)

//     const { password: pass, ...res } = user.toObject()

     

//    setAuthCookie(res, userTokens)

//   sentResponse(res,{
//     success:true,
//     statusCode:httpStatue.OK,
//     message:"successfully logging user",
//     data:{
//       accessTokens: userTokens.accessToken,
//       refreshTokens: userTokens.refreshToken,
//       user:res
//     }
   
//   })

//       })(req,res,next)

//   //  const loginInfo = await authService.credentialsLogin(req.body)

//   //  setAuthCookie(res, loginInfo)

//   // sentResponse(res,{
//   //   success:true,
//   //   statusCode:httpStatue.OK,
//   //   message:"successfully logging user",
//   //   data:loginInfo
   
//   // })

// })

const credentialsLogin = catchAsync(async(req: Request, res: Response, next: NextFunction) => {
  
  passport.authenticate("local", async (err: any, user: any, info: any) => {

    if (err) {
      return next(new AppError(401, err));
    }

    if (!user) {
      return next(new AppError(401, info.message));
    }

    const userTokens = await createUserToken(user);

    // user object থেকে password বাদ দিচ্ছি
    const { password, ...userData } = user.toObject();

    // এখানে res হচ্ছে Express Response object 
    await setAuthCookie(res, userTokens);

    sentResponse(res, {
      success: true,
      statusCode: httpStatue.OK,
      message: "Successfully logged in user",
      data: {
        user: userData
      }
    });

  })(req, res, next);

});



const getNewAccessToken = catchAsync(async(req:Request, res:Response, next:NextFunction)=>{
    const refreshToken = req.cookies.refreshToken
    if(!refreshToken){
      throw new AppError(httpStatue.BAD_REQUEST,"not found refreshToken")
    }

    const tokenInfo = await authService.getNewAccessToken(refreshToken as string)

    setAuthCookie(res, tokenInfo)


  sentResponse(res,{
    success:true,
    statusCode:httpStatue.OK,
    message:"successfully  access token and refreshToken",
    data:null
   
  })

})

const logout = catchAsync(async (req: Request, res: Response) => {
  await authService.revokeRefreshToken(req.cookies.refreshToken);
  const cookieOptions = authCookieOptions();

  res.clearCookie("AccessToken", cookieOptions);
  res.clearCookie("refreshToken", cookieOptions);

  res.status(200).json({
    success: true,
    message: "Successfully logged out",
  });
});

const resetPassword = catchAsync(async (req:Request, res:Response, next:NextFunction)=>{
  
  const decodedToken = req.user;
 
  await authService.resetPassword( req.body, decodedToken as JwtPayload)
  
  sentResponse(res,{
    success:true,
    statusCode:httpStatue.OK,
    message:" password  reset successfully",
    data:null
   
  })
})

const setPassword = catchAsync(async (req:Request, res:Response, next:NextFunction)=>{
  
  
  const decodedToken = req.user as JwtPayload
  const {password} = req.body;

  await authService.setPassword(decodedToken.userId, password)
  
  sentResponse(res,{
    success:true,
    statusCode:httpStatue.OK,
    message:" password  changed successfully",
    data:null
   
  })
})

const changePassword = catchAsync(async (req:Request, res:Response, next:NextFunction)=>{
  
  
  const { oldPassword, newPassword } = req.body;
  const decodedToken = req.user;
 
  await authService.changePassword(oldPassword, newPassword, decodedToken as JwtPayload)
  
  sentResponse(res,{
    success:true,
    statusCode:httpStatue.OK,
    message:" password changed successfully",
    data:null
   
  })
})

const forgotPassword = catchAsync(async (req:Request, res:Response, next:NextFunction)=>{
  
  
  const { email } = req.body;
  
 
  await authService.forgotPassword(email)
  
  sentResponse(res,{
    success:true,
    statusCode:httpStatue.OK,
    message:" email sent successfully",
    data:null
   
  })
})


const googleCallbackController = catchAsync(async (req:Request, res:Response, next:NextFunction)=>{
  
  const redirectTo = req.session?.oauthRedirect || "/";
  if (req.session) delete req.session.oauthRedirect;

  const user = req.user;
  if(!user){
    throw new AppError(httpStatue.NOT_FOUND,"user not found")
  }

  const TokenInfo = await createUserToken(user)

  setAuthCookie(res, TokenInfo)

 const frontendOrigin = new URL(envVers.FRONTEND_URL).origin;
 const targetUrl = new URL(redirectTo, frontendOrigin);
 const safeTarget = targetUrl.origin === frontendOrigin
   ? `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`
   : "/";
 res.redirect(new URL(safeTarget, frontendOrigin).toString())
  
 
})





export const authController ={
    credentialsLogin,
    getNewAccessToken,
    logout,
    changePassword,
    setPassword,
    forgotPassword,
    resetPassword,
    googleCallbackController
}
