const mongoose=require('mongoose');
const { PERMISSION_KEYS, ROLES } = require('../lib/permissions');
const Schema=mongoose.Schema;

// One Boolean per permission, all on by default
const permissionFields=Object.fromEntries(PERMISSION_KEYS.map((key)=>[key,{type:Boolean,default:true}]));

const userSchema=new Schema({
    fullName:{
        type:String,required:true
    },
    email:{
        type:String,required:true,unique:true,lowercase:true,trim:true
    },
    password:{
        type:String,required:true
    },
    createdOn:{
        type:Date,default:Date.now
    },
    role:{type:String,enum:ROLES,default:"user"},
    permissions:{type:new Schema(permissionFields,{_id:false}),default:()=>({})},
    // a disabled account can't log in, and its existing sessions stop working
    isActive:{type:Boolean,default:true},
    lastLoginAt:{type:Date,default:null},
    // Forgot-password: only a SHA-256 hash of the emailed token is stored
    resetPasswordTokenHash:{type:String,default:null,index:true},
    resetPasswordExpires:{type:Date,default:null},
    resetPasswordRequestedAt:{type:Date,default:null}
});
module.exports=mongoose.model("User",userSchema);
