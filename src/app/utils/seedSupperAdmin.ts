import { envVers } from "../config/env";
import { IAuthProvider, IUser, Role } from "../modulars/users/user.interface";
import { User } from "../modulars/users/user.model";
import bcryptjs from "bcrypt";

export const seedSupperAdmin = async ()=>{
    try {
        if (!envVers.SUPER_ADMIN_EMAIL || !envVers.SUPER_ADMIN_PASSWORD) {
            throw new Error("SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD are required for local seeding");
        }

        const isSuperAdminExist = await User.findOne({email:envVers.SUPER_ADMIN_EMAIL})

        if(isSuperAdminExist){
            console.log("super Admin already exists");
            return
        }

        const hashedPassword = await bcryptjs.hash(envVers.SUPER_ADMIN_PASSWORD, Number(envVers.BCRYPT_SALT_ROUND))

        const authProvider:IAuthProvider = {
              provider:"credentials",
              providerID:envVers.SUPER_ADMIN_EMAIL
        }

        const payload: IUser = {
              name:"super_admin",
              role:Role.SUPER_ADMIN,
              email:envVers.SUPER_ADMIN_EMAIL,
              password:hashedPassword,
              IsVerified:true,
              auths:[authProvider]

        } 

        const superAdmin = await User.create(payload)
        console.log("successfully create super admin");
        void superAdmin;

        
    } catch (error) {
        console.log(error);
    }
}
