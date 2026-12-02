
import { useAccountSettings } from '../hooks/useAccountSettings'

import { Camera, Clock3, Eye, EyeOff, KeyRound, Trash2, X } from 'lucide-react'

import type { AuthUser } from '../types'
import { avatar } from '../utils/chat'

import GroupPicture from './GroupPicture'

export default function AccountSettingsModal({ token, currentUser, onClose, onSessionUpdated, onAccountDeleted, onNotice }: {
  token: string
  currentUser: AuthUser
  onClose: () => void
  onSessionUpdated: (token: string, user: AuthUser) => void
  onAccountDeleted: () => void
  onNotice: (text: string) => void
}) {
  const { 
    username, 
    setUsername, 
    dateOfBirth, 
    setDateOfBirth, 
    timeFormat, 
    setTimeFormat, 
    picture, 
    setPicture, 
    removePicture, 
    setRemovePicture, 
    usernamePassword, 
    setUsernamePassword, 
    showUsernamePassword, 
    setShowUsernamePassword, 
    currentPassword, 
    setCurrentPassword, 
    newPassword, 
    setNewPassword, 
    confirmPassword, 
    setConfirmPassword, 
    showCurrentPassword, 
    setShowCurrentPassword, 
    showNewPassword, 
    setShowNewPassword, 
    savingProfile, 
    savingPassword, 
    showDeleteConfirmation, 
    setShowDeleteConfirmation, 
    deletePassword, 
    setDeletePassword, 
    deleteConfirmation, 
    setDeleteConfirmation, 
    showDeletePassword, 
    setShowDeletePassword, 
    deleting, 
    usernameChanged, 
    today, 
    saveProfile, 
    savePassword, 
    deleteAccount 
} = useAccountSettings(token, currentUser, onSessionUpdated, onAccountDeleted, onNotice)
  
    return (
        <div 
            className="modal-backdrop" 
            onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}
        >
            <section 
                className="modal-card account-settings" 
                role="dialog" 
                aria-modal="true" 
                aria-label="Account settings"
            >
                <header>
                    <div>
                        <p className="eyebrow">YOUR ACCOUNT</p>
                        <h2>Settings</h2>
                    </div>
                    
                    <button 
                        type="button" 
                        className="icon-button" 
                        onClick={onClose} 
                        aria-label="Close settings"
                    >
                        <X size={20} />
                    </button>
                </header>

                <form className="settings-section" onSubmit={saveProfile}>

                    <div className="settings-section-title">
                        <div>
                            <strong>Profile & privacy</strong>
                            <small>Your date of birth stays private.</small>
                        </div>
                    </div>

                    <div className="account-photo-row">
                        <span className="group-photo-preview">
                            <GroupPicture 
                                token={token} 
                                mediaId={removePicture ? null : currentUser.profile_media_id ?? null} 
                                fallback={avatar(currentUser.username)} 
                                onError={onNotice} 
                            />
                        </span>

                        <div>
                            <strong>Profile picture</strong>
                            <small>
                                {picture 
                                    ? picture.name 
                                    : currentUser.profile_media_id && !removePicture
                                        ? 'Current picture' 
                                        : 'No picture selected'
                                }
                            </small>
                        </div>

                        <label className="photo-action">
                            <Camera size={17} />
                            <span>Choose</span>
                            <input 
                                type="file" 
                                accept="image/*" 
                                onChange={event => { 
                                    setPicture(event.target.files?.[0] ?? null); 
                                    setRemovePicture(false) 
                                }} 
                            />
                        </label>

                        {currentUser.profile_media_id && !removePicture && 
                            <button 
                                type="button" 
                                className="text-action danger" 
                                onClick={() => { 
                                    setPicture(null); 
                                    setRemovePicture(true) 
                                }}
                            >
                                Remove
                            </button>
                        }
                    </div>

                    <div className="settings-grid">
                        <label htmlFor="accountUsername">Username</label>
                        
                        <input 
                            id="accountUsername" 
                            value={username} 
                            onChange={event => 
                                setUsername(event.target.value)
                            } 
                            minLength={3} 
                            maxLength={30} 
                            autoComplete="username" 
                            required 
                        />

                        <label htmlFor="dateOfBirth">Date of birth</label>
                        <input 
                            id="dateOfBirth" 
                            type="date" 
                            max={today} 
                            value={dateOfBirth} 
                            onChange={event => 
                                setDateOfBirth(event.target.value)
                            } 
                        />
                        <label htmlFor="timeFormat">
                            <Clock3 size={15} /> 
                            Chat time format
                        </label>

                        <select 
                            id="timeFormat" 
                            value={timeFormat} 
                            onChange={event => 
                            setTimeFormat(event.target.value as '12' | '24')
                            }
                        >
                            <option value="12">12-hour — 3:45 PM</option>
                            <option value="24">24-hour — 15:45</option>
                        </select>
                    </div>

                    {usernameChanged && 
                        <div className="settings-sensitive-field">
                            <label htmlFor="usernameCurrentPassword">
                                <KeyRound size={15} /> 
                                Current password to change username
                            </label>

                            <div className="settings-password-field">
                                <input 
                                    id="usernameCurrentPassword" 
                                    type={showUsernamePassword 
                                        ? 'text' 
                                        : 'password'
                                    } 
                                    value={usernamePassword} 
                                    onChange={event => 
                                        setUsernamePassword(event.target.value)
                                    } 
                                    autoComplete="current-password" 
                                    required 
                                />
                                
                                <button 
                                    type="button" 
                                    onClick={() => 
                                        setShowUsernamePassword(value => !value)
                                    } 
                                    aria-label={showUsernamePassword 
                                        ? 'Hide password' 
                                        : 'Show password'
                                    }
                                >
                                    {showUsernamePassword ? 
                                        <EyeOff size={18} /> : <Eye size={18} />
                                    }
                                </button>
                            </div>
                        </div>
                    }

                    <p className="privacy-note">
                        Your birthday is only available in your private account settings. Other users cannot see it.
                    </p>

                    <div className="settings-actions">
                        <button 
                            className="primary-button compact" 
                            disabled={savingProfile}
                        >
                            {savingProfile ? 'SAVING…' : 'SAVE PROFILE'}
                        </button>
                    </div>
                </form>

                <form 
                    className="settings-section password-settings" 
                    onSubmit={savePassword}
                >
                    <div className="settings-section-title">
                        <div>
                            <strong>Change password</strong>
                            <small>Confirm your current password first.</small>
                        </div>
                    </div>

                    <div className="password-settings-grid">
                        <label htmlFor="currentAccountPassword">
                            Current password
                        </label>

                        <div className="settings-password-field">
                            <input 
                                id="currentAccountPassword" 
                                type={showCurrentPassword 
                                    ? 'text' 
                                    : 'password'
                                } 
                                value={currentPassword} 
                                onChange={event => 
                                    setCurrentPassword(event.target.value)
                                } 
                                autoComplete="current-password" 
                                required 
                            />
                            
                            <button 
                                type="button" 
                                onClick={() => 
                                    setShowCurrentPassword(value => !value)
                                } 
                                aria-label={showCurrentPassword 
                                    ? 'Hide current password' 
                                    : 'Show current password'
                                }
                            >
                                {showCurrentPassword 
                                    ? <EyeOff size={18} /> 
                                    : <Eye size={18} />
                                }
                            </button>
                        </div>

                        <label htmlFor="newAccountPassword">New password</label>

                        <div className="settings-password-field">
                            <input 
                                id="newAccountPassword" 
                                type={showNewPassword ? 'text' : 'password'} 
                                value={newPassword} 
                                onChange={event => 
                                    setNewPassword(event.target.value)
                                } 
                                minLength={8} 
                                autoComplete="new-password" 
                                required 
                            />
                            
                            <button 
                                type="button" 
                                onClick={() => 
                                    setShowNewPassword(value => !value)
                                } 
                                aria-label={showNewPassword ? 'Hide new passwords' : 'Show new passwords'}
                            >
                                {showNewPassword 
                                    ? <EyeOff size={18} /> 
                                    : <Eye size={18} />
                                }
                            </button>
                        </div>

                        <label htmlFor="confirmAccountPassword">Confirm new password</label>
                        <input 
                            id="confirmAccountPassword" 
                            type={showNewPassword ? 'text' : 'password'} 
                            value={confirmPassword} 
                            onChange={event => 
                                setConfirmPassword(event.target.value)
                            } 
                            minLength={8} 
                            autoComplete="new-password" 
                            required 
                        />
                    </div>

                    <div className="settings-actions">
                        <button 
                            className="primary-button compact" 
                            disabled={savingPassword}
                        >
                            {savingPassword ? 'CHANGING…' : 'CHANGE PASSWORD'}
                        </button>
                    </div>
                </form>

                <section className="settings-section danger-zone">
                    <div className="settings-section-title">
                        <Trash2 size={18} />
                        
                        <div>
                            <strong>Delete account</strong>
                            <small>Permanently remove your account and personal data.</small>
                        </div>
                    </div>

                    {!showDeleteConfirmation
                        ? <>
                            <p>This removes your messages, private conversations, memberships, profile information, and uploaded files. Shared groups will be transferred to another active member.</p>
                            <button 
                                type="button" 
                                className="delete-account-button" 
                                onClick={() => 
                                    setShowDeleteConfirmation(true)
                                }
                            >
                                DELETE MY ACCOUNT
                            </button>
                        </>

                        : <form className="delete-confirmation" onSubmit={deleteAccount}>
                            <div className="delete-warning">
                                <strong>This cannot be undone.</strong>
                                <span>
                                    Enter your password and type 
                                    <b>DELETE</b> 
                                    to continue.
                                </span>
                            </div>

                            <label htmlFor="deleteAccountPassword">
                                Current password
                            </label>

                            <div className="settings-password-field">
                                <input 
                                    id="deleteAccountPassword" 
                                    type={showDeletePassword ? 'text' : 'password'} 
                                    value={deletePassword} 
                                    onChange={event => 
                                        setDeletePassword(event.target.value)
                                    } 
                                    autoComplete="current-password" 
                                    required 
                                />
                                
                                <button 
                                    type="button" 
                                    onClick={() => 
                                        setShowDeletePassword(value => !value)
                                    } 
                                    aria-label={showDeletePassword ? 'Hide deletion password' : 'Show deletion password'}
                                >
                                    {showDeletePassword 
                                        ? <EyeOff size={18} /> 
                                        : <Eye size={18} />
                                    }
                                </button>
                            </div>

                            <label htmlFor="deleteAccountConfirmation">Type DELETE</label>
                            <input 
                                id="deleteAccountConfirmation" 
                                value={deleteConfirmation} 
                                onChange={event => 
                                    setDeleteConfirmation(event.target.value)
                                } 
                                autoComplete="off" 
                                placeholder="DELETE" 
                                required 
                            />

                            <div className="delete-actions">
                                <button 
                                    type="button" 
                                    className="text-action" 
                                    disabled={deleting} 
                                    onClick={() => { 
                                        setShowDeleteConfirmation(false); 
                                        setDeletePassword(''); 
                                        setDeleteConfirmation('') 
                                    }}
                                >
                                    Cancel
                                </button>
                            
                            <button 
                                className="delete-account-button" 
                                disabled={deleting || deleteConfirmation !== 'DELETE'}
                            >
                                {deleting ? 'DELETING…' : 'PERMANENTLY DELETE'}
                            </button>
                        </div>
                    </form>}
                </section>
            </section>
        </div>
    )
}