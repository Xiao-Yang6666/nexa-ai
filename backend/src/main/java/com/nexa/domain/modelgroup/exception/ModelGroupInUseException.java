package com.nexa.domain.modelgroup.exception;

import com.nexa.domain.kernel.DomainException;

/** 价格组仍被供应账号引用，不能删除（HTTP 409）。 */
public class ModelGroupInUseException extends DomainException {

    public ModelGroupInUseException(String code, long accountCount) {
        super("MODEL_GROUP_IN_USE",
                "model group is still used by " + accountCount + " provider account(s): " + code);
    }
}
